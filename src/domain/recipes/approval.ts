import { ALLERGEN_IDS } from "../allergens/catalog";
import type {IngredientRevision} from "../ingredients/ingredient";
import type {RecipeRevision} from "./recipe";
import {DomainError} from "../shared/domain-error";
export interface ApprovalContext{ingredients:ReadonlyMap<string,IngredientRevision>;recipes:ReadonlyMap<string,RecipeRevision>;unresolvedDependencyIds:readonly string[];calculationVersion:number}
function hasCompleteAllergenCoverage(assertions:RecipeRevision["calculatedAssertions"]):boolean{
 const ids=assertions.map(item=>item.allergenId);
 return ids.length===ALLERGEN_IDS.length&&new Set(ids).size===ALLERGEN_IDS.length&&ALLERGEN_IDS.every(id=>ids.includes(id as typeof ids[number]));
}
export function assertRecipeCanBeApproved(root:RecipeRevision,context:ApprovalContext):void{
 if(root.lines.length===0)throw new DomainError("A recipe without dependencies cannot be approved.","EMPTY_RECIPE");
 if(context.unresolvedDependencyIds.length)throw new DomainError("Recipe has unresolved dependencies.","UNRESOLVED_DEPENDENCIES",{ids:context.unresolvedDependencyIds});
 const active=new Set<string>(),visited=new Set<string>();
 const visit=(recipe:RecipeRevision,isRoot:boolean):void=>{
  if(active.has(recipe.id))throw new DomainError("Circular sub-recipe dependency detected.","RECIPE_CYCLE",{id:recipe.id});
  if(visited.has(recipe.id))return;
  if(recipe.calculationVersion!==context.calculationVersion)throw new DomainError("Recipe calculation is stale.","STALE_CALCULATION",{id:recipe.id});
  if(!isRoot&&(recipe.status!=="APPROVED"||!hasCompleteAllergenCoverage(recipe.calculatedAssertions)||recipe.calculatedAssertions.some(x=>x.state==="UNKNOWN")))throw new DomainError("Nested recipe is not fully approved with a complete known calculation.","UNAPPROVED_SUB_RECIPE",{id:recipe.id});
  active.add(recipe.id);
  for(const line of recipe.lines){
   if(line.kind==="INGREDIENT"){
    const ingredient=context.ingredients.get(line.ingredientRevisionId);
    if(!ingredient)throw new DomainError("Ingredient revision is missing.","MISSING_INGREDIENT",{id:line.ingredientRevisionId});
    if(ingredient.status!=="VERIFIED")throw new DomainError("Every ingredient revision must be verified before approval.","UNVERIFIED_INGREDIENT",{id:ingredient.id,status:ingredient.status});
   }else{
    const nested=context.recipes.get(line.recipeRevisionId);
    if(!nested)throw new DomainError("Sub-recipe revision is missing.","MISSING_RECIPE",{id:line.recipeRevisionId});
    if(nested.recipeId===recipe.recipeId)throw new DomainError("A recipe cannot depend on another revision of the same recipe aggregate.","SELF_REFERENCING_RECIPE_AGGREGATE",{recipeId:recipe.recipeId,revisionId:nested.id});
    visit(nested,false);
   }
  }
  active.delete(recipe.id);visited.add(recipe.id);
 };
 visit(root,true);
 if(!hasCompleteAllergenCoverage(root.calculatedAssertions))throw new DomainError("A complete, unique 14-allergen calculation is required.","INCOMPLETE_CALCULATION");
 if(root.calculatedAssertions.some(x=>x.state==="UNKNOWN"))throw new DomainError("Unknown allergen information blocks approval.","UNKNOWN_ALLERGEN");
}
