import {z} from "zod";
import {ALLERGEN_STATES} from "../allergens/allergen-state";
import {ALLERGEN_IDS,isAllergenId} from "../allergens/catalog";
const positiveQuantity=z.number().finite().positive();
const lineSchema=z.discriminatedUnion("kind",[
 z.object({kind:z.literal("INGREDIENT"),ingredientRevisionId:z.uuid(),quantity:positiveQuantity,unit:z.string().trim().min(1).max(24)}).strict(),
 z.object({kind:z.literal("SUB_RECIPE"),recipeRevisionId:z.uuid(),quantity:positiveQuantity,unit:z.string().trim().min(1).max(24)}).strict()
]);
const assertionSchema=z.object({
 allergenId:z.string().refine(isAllergenId),state:z.enum(ALLERGEN_STATES),
 sourceId:z.string().optional(),evidenceScope:z.string().optional(),
 verifiedAt:z.iso.datetime({offset:true}).optional(),reviewerId:z.string().optional(),
 sourceRevisionIds:z.array(z.uuid()).max(500).optional()
}).strict();
export const recipeRevisionSchema=z.object({
 id:z.uuid(),recipeId:z.uuid(),version:z.number().int().positive(),name:z.string().trim().min(1).max(160),
 lines:z.array(lineSchema).min(1).max(500),status:z.enum(["DRAFT","REVIEW_REQUIRED","APPROVED","REJECTED","SUPERSEDED"]),
 calculatedAssertions:z.array(assertionSchema).max(14),calculationVersion:z.number().int().positive(),createdAt:z.iso.datetime({offset:true})
}).strict().superRefine((recipe,ctx)=>{
 if(recipe.status==="APPROVED"){
  const ids=recipe.calculatedAssertions.map(a=>a.allergenId);
  if(ids.length!==ALLERGEN_IDS.length||new Set(ids).size!==ALLERGEN_IDS.length||!ALLERGEN_IDS.every(id=>ids.includes(id)))ctx.addIssue({code:"custom",message:"Approval requires exactly one calculation result for each regulated allergen.",path:["calculatedAssertions"]});
 }
});
