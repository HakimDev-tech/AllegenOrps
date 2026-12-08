import type {IngredientRevision} from "../ingredients/ingredient";
import type {RecipeRevision} from "./recipe";
import {DomainError} from "../shared/domain-error";
export interface ApprovalContext{ingredients:ReadonlyMap<string,IngredientRevision>;recipes:ReadonlyMap<string,RecipeRevision>;unresolvedDependencyIds:readonly string[];calculationVersion:number}
export function assertRecipeCanBeApproved(root:RecipeRevision,context:ApprovalContext):void{
 if(root.lines.length===0)throw new DomainError("A recipe without dependencies cannot be approved.","EMPTY_RECIPE");
 if(context.unresolvedDependencyIds.length)throw new DomainError("Recipe has unresolved dependencies.","UNRESOLVED_DEPENDENCIES",{ids:context.unresolvedDependencyIds});
 if(root.calculationVersion!==context.calculationVersion)throw new DomainError("Recipe calculation is stale.","STALE_CALCULATION");
 const active=new Set<string>(),visited=new Set<string>();
 const visit=(recipe:RecipeRevision):void=>{
  if(active.has(recipe.id))throw new DomainError("Circular sub-recipe dependency detected.","RECIPE_CYCLE",{id:recipe.id});
  if(visited.has(recipe.id))return;
  active.add(recipe.id);
  for(const line of recipe.lines){
   if(line.kind==="INGREDIENT"){
    const ingredient=context.ingredients.get(line.ingredientRevisionId);
    if(!ingredient)throw new DomainError("Ingredient revision is missing.","MISSING_INGREDIENT",{id:line.ingredientRevisionId});
    if(ingredient.status!=="VERIFIED")throw new DomainError("Every ingredient revision must be verified before approval.","UNVERIFIED_INGREDIENT",{id:ingredient.id,status:ingredient.status});
   }else{
    const nested=context.recipes.get(line.recipeRevisionId);
    if(!nested)throw new DomainError("Sub-recipe revision is missing.","MISSING_RECIPE",{id:line.recipeRevisionId});
    if(nested.status!=="APPROVED")throw new DomainError("Every nested recipe revision must already be approved.","UNAPPROVED_SUB_RECIPE",{id:nested.id,status:nested.status});
    visit(nested);
   }
  }
  active.delete(recipe.id);visited.add(recipe.id);
 };
 visit(root);
 if(root.calculatedAssertions.length!==14)throw new DomainError("A complete allergen calculation is required.","INCOMPLETE_CALCULATION");
 if(root.calculatedAssertions.some(x=>x.state==="UNKNOWN"))throw new DomainError("Unknown allergen information blocks approval.","UNKNOWN_ALLERGEN");
}