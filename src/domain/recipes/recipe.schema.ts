import {z} from "zod";
import {ALLERGEN_STATES} from "../allergens/allergen-state";
import {isAllergenId} from "../allergens/catalog";
const positiveQuantity=z.number().finite().positive();
const lineSchema=z.discriminatedUnion("kind",[
 z.object({kind:z.literal("INGREDIENT"),ingredientRevisionId:z.uuid(),quantity:positiveQuantity,unit:z.string().trim().min(1).max(24)}).strict(),
 z.object({kind:z.literal("SUB_RECIPE"),recipeRevisionId:z.uuid(),quantity:positiveQuantity,unit:z.string().trim().min(1).max(24)}).strict()
]);
const assertionSchema=z.object({allergenId:z.string().refine(isAllergenId),state:z.enum(ALLERGEN_STATES),sourceId:z.string().optional(),evidenceScope:z.string().optional(),verifiedAt:z.iso.datetime({offset:true}).optional(),reviewerId:z.string().optional()}).strict();
export const recipeRevisionSchema=z.object({
 id:z.uuid(),recipeId:z.uuid(),version:z.number().int().positive(),name:z.string().trim().min(1).max(160),
 lines:z.array(lineSchema).min(1).max(500),status:z.enum(["DRAFT","REVIEW_REQUIRED","APPROVED","SUPERSEDED"]),
 calculatedAssertions:z.array(assertionSchema).max(14),calculationVersion:z.number().int().positive(),createdAt:z.iso.datetime({offset:true})
}).strict().superRefine((recipe,ctx)=>{
 const keys=recipe.lines.map(line=>line.kind==="INGREDIENT"?line.ingredientRevisionId:line.recipeRevisionId);
 if(new Set(keys).size!==keys.length)ctx.addIssue({code:"custom",message:"Duplicate direct dependency lines are not allowed; consolidate quantities.",path:["lines"]});
 if(recipe.status==="APPROVED"&&recipe.calculatedAssertions.length!==14)ctx.addIssue({code:"custom",message:"Approval requires a complete 14-category calculation snapshot.",path:["calculatedAssertions"]});
});