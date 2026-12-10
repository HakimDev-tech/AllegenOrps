import type {AllergenAssertion} from "../allergens/allergen-state";
export type IngredientStatus="UNVERIFIED"|"VERIFIED"|"REVIEW_REQUIRED"|"REJECTED"|"ARCHIVED";
export interface IngredientRevision{id:string;ingredientId:string;version:number;name:string;brand?:string;supplierName?:string;supplierReference?:string;composition:string;assertions:readonly AllergenAssertion[];status:IngredientStatus;evidenceIds:readonly string[];verifiedAt?:string;createdAt:string}
