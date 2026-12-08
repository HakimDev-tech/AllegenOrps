import {z} from "zod";
import {ALLERGEN_STATES} from "../allergens/allergen-state";
import {ALLERGEN_IDS,isAllergenId} from "../allergens/catalog";
const dateTime=z.iso.datetime({offset:true});
export const allergenAssertionSchema=z.object({
 allergenId:z.string().refine(isAllergenId,{message:"Unsupported allergen identifier."}),
 state:z.enum(ALLERGEN_STATES),
 sourceId:z.string().min(1).optional(),
 evidenceScope:z.string().min(1).optional(),
 verifiedAt:dateTime.optional(),
 reviewerId:z.string().min(1).optional()
}).strict();
export const ingredientRevisionSchema=z.object({
 id:z.uuid(),ingredientId:z.uuid(),version:z.number().int().positive(),
 name:z.string().trim().min(1).max(160),brand:z.string().trim().max(120).optional(),
 supplierName:z.string().trim().max(160).optional(),supplierReference:z.string().trim().max(120).optional(),
 composition:z.string().trim().max(10000),assertions:z.array(allergenAssertionSchema).max(14),
 status:z.enum(["UNVERIFIED","VERIFIED","REVIEW_REQUIRED","REJECTED","ARCHIVED"]),
 evidenceIds:z.array(z.uuid()).max(100),verifiedAt:dateTime.optional(),createdAt:dateTime
}).strict().superRefine((v,ctx)=>{
 const ids=v.assertions.map(a=>a.allergenId);
 if(new Set(ids).size!==ids.length)ctx.addIssue({code:"custom",message:"Duplicate allergen assertions.",path:["assertions"]});
 if(v.status==="VERIFIED"){
  if(!v.verifiedAt)ctx.addIssue({code:"custom",message:"VERIFIED requires verifiedAt.",path:["verifiedAt"]});
  if(ids.length!==ALLERGEN_IDS.length||!ALLERGEN_IDS.every(id=>ids.includes(id)))ctx.addIssue({code:"custom",message:"VERIFIED requires exactly one assertion for each regulated allergen.",path:["assertions"]});
  if(v.assertions.some(a=>!a.sourceId||!a.evidenceScope||!a.verifiedAt||!a.reviewerId))ctx.addIssue({code:"custom",message:"VERIFIED assertions require source, evidence scope, timestamp and reviewer.",path:["assertions"]});
 }
 if(v.assertions.some(a=>a.state==="ABSENT_VERIFIED"&&(!a.sourceId||!a.evidenceScope||!a.verifiedAt)))ctx.addIssue({code:"custom",message:"ABSENT_VERIFIED requires source, scope and timestamp.",path:["assertions"]});
});
