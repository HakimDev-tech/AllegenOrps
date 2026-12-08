import {ingredientRevisionSchema} from "./ingredient.schema";
import type {IngredientRevision} from "./ingredient";
import type {AllergenAssertion} from "../allergens/allergen-state";
import {DomainError} from "../shared/domain-error";

export interface IngredientRevisionDraft {
  id:string; createdAt:string; name:string; brand?:string; supplierName?:string;
  supplierReference?:string; composition:string; assertions:readonly AllergenAssertion[];
  evidenceIds:readonly string[];
}

/** Creates a new unverified snapshot without inheriting the previous verification decision. */
export function createNextIngredientRevision(previous:IngredientRevision,draft:IngredientRevisionDraft):IngredientRevision {
  if(previous.status==="ARCHIVED") throw new DomainError("An archived ingredient cannot receive a new revision.","ARCHIVED_INGREDIENT");
  if(draft.id===previous.id) throw new DomainError("A revision must have a new revision ID.","DUPLICATE_REVISION_ID");
  const candidate:IngredientRevision={
    id:draft.id,ingredientId:previous.ingredientId,version:previous.version+1,name:draft.name,
    ...(draft.brand===undefined?{}:{brand:draft.brand}),
    ...(draft.supplierName===undefined?{}:{supplierName:draft.supplierName}),
    ...(draft.supplierReference===undefined?{}:{supplierReference:draft.supplierReference}),
    composition:draft.composition,assertions:draft.assertions,status:"UNVERIFIED",
    evidenceIds:draft.evidenceIds,createdAt:draft.createdAt
  };
  const parsed=ingredientRevisionSchema.safeParse(candidate);
  if(!parsed.success) throw new DomainError("The new ingredient revision is invalid.","INVALID_INGREDIENT_REVISION",{
    issues:parsed.error.issues.map(issue=>({path:issue.path,message:issue.message}))
  });
  return parsed.data;
}
