import type {AllergenId} from "./catalog";
export const ALLERGEN_STATES=["CONTAINS","MAY_CONTAIN","ABSENT_VERIFIED","UNKNOWN"] as const;
export type AllergenState=typeof ALLERGEN_STATES[number];
export interface AllergenAssertion{allergenId:AllergenId;state:AllergenState;sourceId?:string;evidenceScope?:string;verifiedAt?:string;reviewerId?:string}
const precedence:Record<AllergenState,number>={CONTAINS:4,MAY_CONTAIN:3,UNKNOWN:2,ABSENT_VERIFIED:1};
export function summarizeAllergenStates(states:readonly AllergenState[]):AllergenState{
 if(states.length===0)return "UNKNOWN";
 return states.reduce((a,b)=>precedence[b]>precedence[a]?b:a);
}