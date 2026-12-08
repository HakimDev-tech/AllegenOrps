import {describe,it,expect} from "vitest";
import {recipeRevisionSchema} from "../../src/domain/recipes/recipe.schema";
const base={id:"550e8400-e29b-41d4-a716-446655440000",recipeId:"550e8400-e29b-41d4-a716-446655440001",version:1,name:"Bread",lines:[{kind:"INGREDIENT",ingredientRevisionId:"550e8400-e29b-41d4-a716-446655440002",quantity:1,unit:"kg"}],status:"DRAFT",calculatedAssertions:[],calculationVersion:1,createdAt:"2026-01-01T00:00:00Z"};
describe("recipeRevisionSchema",()=>{
 it("accepts a valid draft",()=>expect(recipeRevisionSchema.safeParse(base).success).toBe(true));
 it("rejects zero or negative quantities",()=>{for(const quantity of [0,-1,Number.NaN,Infinity])expect(recipeRevisionSchema.safeParse({...base,lines:[{...base.lines[0],quantity}]}).success).toBe(false)});
 it("rejects empty dependency lists",()=>expect(recipeRevisionSchema.safeParse({...base,lines:[]}).success).toBe(false));
 it("rejects unknown fields",()=>expect(recipeRevisionSchema.safeParse({...base,unexpected:true}).success).toBe(false));
});