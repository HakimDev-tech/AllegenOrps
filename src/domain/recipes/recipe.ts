import type {AllergenAssertion} from "../allergens/allergen-state";
export type RecipeStatus="DRAFT"|"REVIEW_REQUIRED"|"APPROVED"|"REJECTED"|"SUPERSEDED";
export interface IngredientRecipeLine{kind:"INGREDIENT";ingredientRevisionId:string;quantity:number;unit:string}
export interface SubRecipeLine{kind:"SUB_RECIPE";recipeRevisionId:string;quantity:number;unit:string}
export type RecipeLine=IngredientRecipeLine|SubRecipeLine;
export interface RecipeRevision{id:string;recipeId:string;version:number;name:string;lines:readonly RecipeLine[];status:RecipeStatus;calculatedAssertions:readonly AllergenAssertion[];calculationVersion:number;createdAt:string}
