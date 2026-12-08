import type {IngredientRevision} from "../ingredients/ingredient";
import type {RecipeRevision} from "./recipe";
import {DomainError} from "../shared/domain-error";
export interface ApprovalContext{ingredients:ReadonlyMap<string,IngredientRevision>;unresolvedDependencyIds:readonly string[];calculationVersion:number}
export function assertRecipeCanBeApproved(recipe:RecipeRevision,context:ApprovalContext):void{
 if(recipe.lines.length===0)throw new DomainError("A recipe without dependencies cannot be approved.","EMPTY_RECIPE");
 if(context.unresolvedDependencyIds.length)throw new DomainError("Recipe has unresolved dependencies.","UNRESOLVED_DEPENDENCIES",{ids:context.unresolvedDependencyIds});
 if(recipe.calculationVersion!==context.calculationVersion)throw new DomainError("Recipe calculation is stale.","STALE_CALCULATION");
 const ingredientIds=recipe.lines.filter(x=>x.kind==="INGREDIENT").map(x=>x.ingredientRevisionId);
 for(const id of ingredientIds){const ingredient=context.ingredients.get(id);if(!ingredient)throw new DomainError("Ingredient revision is missing.","MISSING_INGREDIENT",{id});if(ingredient.status!=="VERIFIED")throw new DomainError("Every ingredient revision must be verified before approval.","UNVERIFIED_INGREDIENT",{id,status:ingredient.status})}
 if(recipe.calculatedAssertions.length!==14)throw new DomainError("A complete allergen calculation is required.","INCOMPLETE_CALCULATION");
 if(recipe.calculatedAssertions.some(x=>x.state==="UNKNOWN"))throw new DomainError("Unknown allergen information blocks approval.","UNKNOWN_ALLERGEN");
}