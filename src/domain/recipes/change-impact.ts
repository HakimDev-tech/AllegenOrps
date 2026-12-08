import {recipeRevisionSchema} from "./recipe.schema";
import {ingredientRevisionSchema} from "../ingredients/ingredient.schema";
import type {IngredientRevision} from "../ingredients/ingredient";
import type {RecipeRevision,RecipeLine} from "./recipe";
import type {RecipeGraph} from "./aggregate-allergens";
import {DomainError} from "../shared/domain-error";

export interface RecipeImpact {
  previous:RecipeRevision;
  proposed:RecipeRevision;
  directlyAffected:boolean;
  affectedThroughRecipeRevisionIds:readonly string[];
}
export interface IngredientChangeImpactInput {
  graph:RecipeGraph;
  previousIngredientRevisionId:string;
  nextIngredientRevision:IngredientRevision;
  /** Exact current recipe revision IDs selected by the application layer. */
  currentRecipeRevisionIds:readonly string[];
  /** New UUID for every impacted recipe revision, keyed by its previous revision ID. */
  newRecipeRevisionIds:ReadonlyMap<string,string>;
  createdAt:string;
}
export interface IngredientChangeImpactPlan {
  ingredient:{previousRevisionId:string;nextRevision:IngredientRevision};
  impacts:readonly RecipeImpact[];
  impactedRecipeRevisionIds:readonly string[];
  directlyAffectedRecipeRevisionIds:readonly string[];
}

/**
 * Pure plan builder: it never persists, mutates, supersedes or approves.
 * Current-catalogue roots are explicit; exact nested revision references are traversed.
 */
export function planIngredientChangeImpact(input:IngredientChangeImpactInput):IngredientChangeImpactPlan {
  const previous=input.graph.ingredients.get(input.previousIngredientRevisionId);
  if(!previous) throw new DomainError("Previous ingredient revision was not found.","MISSING_PREVIOUS_INGREDIENT",{id:input.previousIngredientRevisionId});
  if(previous.status==="ARCHIVED") throw new DomainError("An archived ingredient cannot be revised.","ARCHIVED_INGREDIENT");
  const next=input.nextIngredientRevision;
  const parsedNext=ingredientRevisionSchema.safeParse(next);
  if(!parsedNext.success||next.status!=="UNVERIFIED"||input.graph.ingredients.has(next.id)||next.ingredientId!==previous.ingredientId||next.version!==previous.version+1||next.id===previous.id) {
    throw new DomainError("Next ingredient revision must preserve ingredient identity and increment the version by one.","INVALID_INGREDIENT_SUCCESSOR");
  }
  if(!Number.isFinite(Date.parse(input.createdAt))) throw new DomainError("A valid creation timestamp is required.","INVALID_TIMESTAMP");
  if(input.currentRecipeRevisionIds.length===0) return {
    ingredient:{previousRevisionId:previous.id,nextRevision:next},impacts:[],impactedRecipeRevisionIds:[],directlyAffectedRecipeRevisionIds:[]
  };
  if(new Set(input.currentRecipeRevisionIds).size!==input.currentRecipeRevisionIds.length) {
    throw new DomainError("Current recipe revision IDs must be unique.","DUPLICATE_CURRENT_RECIPE");
  }
  const visited=new Set<string>(),active=new Set<string>(),postOrder:RecipeRevision[]=[];
  const directIds=new Set<string>(),affected=new Set<string>();
  const visit=(revisionId:string):boolean=>{
    if(active.has(revisionId)) throw new DomainError("Circular sub-recipe dependency detected.","RECIPE_CYCLE",{recipeRevisionId:revisionId});
    if(visited.has(revisionId)) return affected.has(revisionId);
    const recipe=input.graph.recipes.get(revisionId);
    if(!recipe) throw new DomainError("A recipe dependency is missing from the graph.","MISSING_RECIPE_DEPENDENCY",{recipeRevisionId:revisionId});
    active.add(revisionId);
    let isAffected=false;
    for(const line of recipe.lines) {
      if(line.kind==="INGREDIENT") {
        if(!input.graph.ingredients.has(line.ingredientRevisionId)) throw new DomainError("An ingredient dependency is missing from the graph.","MISSING_INGREDIENT_DEPENDENCY",{ingredientRevisionId:line.ingredientRevisionId,recipeRevisionId:revisionId});
        if(line.ingredientRevisionId===previous.id) isAffected=true;
      } else if(visit(line.recipeRevisionId)) isAffected=true;
    }
    active.delete(revisionId);
    visited.add(revisionId);
    if(isAffected) {
      affected.add(revisionId);
      if(recipe.lines.some(line=>line.kind==="INGREDIENT"&&line.ingredientRevisionId===previous.id)) directIds.add(revisionId);
      postOrder.push(recipe);
    }
    return isAffected;
  };
  for(const rootId of input.currentRecipeRevisionIds) visit(rootId);

  const idSet=new Set<string>();
  for(const oldRecipe of postOrder) {
    const newId=input.newRecipeRevisionIds.get(oldRecipe.id);
    if(!newId) throw new DomainError("A new revision ID is required for every impacted recipe.","MISSING_RECIPE_REVISION_ID",{recipeRevisionId:oldRecipe.id});
    if(newId===oldRecipe.id||idSet.has(newId)||input.graph.recipes.has(newId)) throw new DomainError("New recipe revision IDs must be unique and must not collide with existing revisions.","INVALID_RECIPE_REVISION_ID",{recipeRevisionId:oldRecipe.id,newId});
    idSet.add(newId);
  }

  const nextVersionByRecipeId=new Map<string,number>();
  for(const recipe of input.graph.recipes.values()) nextVersionByRecipeId.set(recipe.recipeId,Math.max(nextVersionByRecipeId.get(recipe.recipeId)??0,recipe.version));
  const proposedByOldId=new Map<string,RecipeRevision>(),impacts:RecipeImpact[]=[];
  for(const oldRecipe of postOrder) {
    const lines:RecipeLine[]=oldRecipe.lines.map(line=>{
      if(line.kind==="INGREDIENT"&&line.ingredientRevisionId===previous.id) return {...line,ingredientRevisionId:next.id};
      if(line.kind==="SUB_RECIPE") {
        const replacement=proposedByOldId.get(line.recipeRevisionId);
        if(replacement) return {...line,recipeRevisionId:replacement.id};
      }
      return {...line};
    });
    const version=(nextVersionByRecipeId.get(oldRecipe.recipeId)??oldRecipe.version)+1;
    nextVersionByRecipeId.set(oldRecipe.recipeId,version);
    const proposed:RecipeRevision={
      ...oldRecipe,id:input.newRecipeRevisionIds.get(oldRecipe.id)!,version,lines,
      status:"REVIEW_REQUIRED",calculatedAssertions:[],createdAt:input.createdAt
    };
    const parsed=recipeRevisionSchema.safeParse(proposed);
    if(!parsed.success) throw new DomainError("A proposed recipe revision failed domain validation.","INVALID_PROPOSED_RECIPE_REVISION",{
      recipeRevisionId:oldRecipe.id,issues:parsed.error.issues.map(issue=>({path:issue.path,message:issue.message}))
    });
    proposedByOldId.set(oldRecipe.id,parsed.data);
    const affectedThrough=oldRecipe.lines
      .filter((line):line is Extract<RecipeLine,{kind:"SUB_RECIPE"}>=>line.kind==="SUB_RECIPE"&&proposedByOldId.has(line.recipeRevisionId))
      .map(line=>line.recipeRevisionId).filter((id,index,all)=>all.indexOf(id)===index).sort();
    impacts.push({previous:oldRecipe,proposed:parsed.data,directlyAffected:directIds.has(oldRecipe.id),affectedThroughRecipeRevisionIds:affectedThrough});
  }
  return {
    ingredient:{previousRevisionId:previous.id,nextRevision:next},
    impacts,impactedRecipeRevisionIds:impacts.map(item=>item.previous.id),
    directlyAffectedRecipeRevisionIds:[...directIds].sort()
  };
}
