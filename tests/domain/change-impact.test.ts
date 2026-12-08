import {describe,it,expect} from "vitest";
import {createNextIngredientRevision} from "../../src/domain/ingredients/create-revision";
import {planIngredientChangeImpact} from "../../src/domain/recipes/change-impact";
import type {IngredientRevision} from "../../src/domain/ingredients/ingredient";
import type {RecipeRevision} from "../../src/domain/recipes/recipe";
import {ALLERGEN_IDS} from "../../src/domain/allergens/catalog";

const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,"0")}`;
const ingredient=(revisionId:string,ingredientId:string,version:number,state:"CONTAINS"|"MAY_CONTAIN"|"ABSENT_VERIFIED"|"UNKNOWN"="ABSENT_VERIFIED"):IngredientRevision=>({
  id:revisionId,ingredientId,version,name:ingredientId,composition:"",status:"VERIFIED",evidenceIds:[],
  createdAt:"2026-01-01T00:00:00Z",verifiedAt:"2026-01-01T00:00:00Z",
  assertions:[{allergenId:"MILK",state,...(state==="ABSENT_VERIFIED"?{sourceId:"supplier",evidenceScope:"full specification",verifiedAt:"2026-01-01T00:00:00Z"}:{})}]
});
const recipe=(revisionId:string,recipeId:string,version:number,lines:RecipeRevision["lines"],status:RecipeRevision["status"]="APPROVED"):RecipeRevision=>({
  id:revisionId,recipeId,version,name:recipeId,lines,status,calculatedAssertions:ALLERGEN_IDS.map(allergenId=>({allergenId,state:"ABSENT_VERIFIED" as const,sourceId:"approved-snapshot",evidenceScope:"complete recipe review",verifiedAt:"2026-01-01T00:00:00Z"})),calculationVersion:1,createdAt:"2026-01-01T00:00:00Z"
});
const makeNext=(previous:IngredientRevision)=>createNextIngredientRevision(previous,{
  id:id(2),createdAt:"2026-02-01T00:00:00Z",name:previous.name,composition:"Updated supplier specification",
  assertions:[{allergenId:"MILK",state:"CONTAINS"}],evidenceIds:[]
});

describe("ingredient revision creation",()=>{
  it("creates a new unverified version without mutating the approved source revision",()=>{
    const previous=ingredient(id(1),id(10),1),next=makeNext(previous);
    expect(next.version).toBe(2); expect(next.ingredientId).toBe(previous.ingredientId);
    expect(next.status).toBe("UNVERIFIED"); expect(previous.status).toBe("VERIFIED");
    expect(previous.assertions[0].state).toBe("ABSENT_VERIFIED");
  });
  it("rejects revision IDs that are not valid UUIDs",()=>{
    const previous=ingredient(id(1),id(10),1);
    expect(()=>createNextIngredientRevision(previous,{id:"bad",createdAt:"2026-02-01T00:00:00Z",name:"Flour",composition:"",assertions:[],evidenceIds:[]})).toThrow();
  });
});

describe("planIngredientChangeImpact",()=>{
  const previous=ingredient(id(1),id(10),1),next=makeNext(previous);
  it("creates direct and transitive dependent revisions bottom-up",()=>{
    const base=recipe(id(20),id(120),1,[{kind:"INGREDIENT",ingredientRevisionId:previous.id,quantity:1,unit:"kg"}]);
    const middle=recipe(id(21),id(121),1,[{kind:"SUB_RECIPE",recipeRevisionId:base.id,quantity:1,unit:"kg"}]);
    const top=recipe(id(22),id(122),1,[{kind:"SUB_RECIPE",recipeRevisionId:middle.id,quantity:1,unit:"kg"}]);
    const plan=planIngredientChangeImpact({
      graph:{ingredients:new Map([[previous.id,previous]]),recipes:new Map([[base.id,base],[middle.id,middle],[top.id,top]])},
      previousIngredientRevisionId:previous.id,nextIngredientRevision:next,currentRecipeRevisionIds:[top.id],
      newRecipeRevisionIds:new Map([[base.id,id(30)],[middle.id,id(31)],[top.id,id(32)]]),createdAt:"2026-02-01T00:00:00Z"
    });
    expect(plan.impacts.map(x=>x.previous.id)).toEqual([base.id,middle.id,top.id]);
    expect(plan.impacts.every(x=>x.proposed.status==="REVIEW_REQUIRED")).toBe(true);
    expect(plan.impacts.every(x=>x.proposed.calculatedAssertions.length===0)).toBe(true);
    expect(plan.impacts.every(x=>x.proposed.createdAt==="2026-02-01T00:00:00Z")).toBe(true);
    expect(plan.impacts[0].proposed.lines[0]).toMatchObject({kind:"INGREDIENT",ingredientRevisionId:next.id});
    expect(plan.impacts[1].proposed.lines[0]).toMatchObject({kind:"SUB_RECIPE",recipeRevisionId:id(30)});
    expect(plan.impacts[2].proposed.lines[0]).toMatchObject({kind:"SUB_RECIPE",recipeRevisionId:id(31)});
    expect(base.status).toBe("APPROVED");
    expect(base.lines[0]).toMatchObject({kind:"INGREDIENT",ingredientRevisionId:previous.id});
  });
  it("does not create impact revisions for unrelated recipes",()=>{
    const other=ingredient(id(3),id(13),1);
    const unrelated=recipe(id(23),id(123),1,[{kind:"INGREDIENT",ingredientRevisionId:other.id,quantity:1,unit:"g"}]);
    const plan=planIngredientChangeImpact({
      graph:{ingredients:new Map([[previous.id,previous],[other.id,other]]),recipes:new Map([[unrelated.id,unrelated]])},
      previousIngredientRevisionId:previous.id,nextIngredientRevision:next,currentRecipeRevisionIds:[unrelated.id],
      newRecipeRevisionIds:new Map(),createdAt:"2026-02-01T00:00:00Z"
    });
    expect(plan.impacts).toHaveLength(0);
  });
  it("returns no impacts when the current catalogue is empty",()=>{
    const plan=planIngredientChangeImpact({graph:{ingredients:new Map([[previous.id,previous]]),recipes:new Map()},previousIngredientRevisionId:previous.id,nextIngredientRevision:next,currentRecipeRevisionIds:[],newRecipeRevisionIds:new Map(),createdAt:"2026-02-01T00:00:00Z"});
    expect(plan.impacts).toEqual([]);
  });
  it("rejects cycles in the reachable recipe graph",()=>{
    const a=recipe(id(20),id(120),1,[{kind:"SUB_RECIPE",recipeRevisionId:id(21),quantity:1,unit:"g"}]);
    const b=recipe(id(21),id(121),1,[{kind:"SUB_RECIPE",recipeRevisionId:a.id,quantity:1,unit:"g"},{kind:"INGREDIENT",ingredientRevisionId:previous.id,quantity:1,unit:"g"}]);
    expect(()=>planIngredientChangeImpact({graph:{ingredients:new Map([[previous.id,previous]]),recipes:new Map([[a.id,a],[b.id,b]])},previousIngredientRevisionId:previous.id,nextIngredientRevision:next,currentRecipeRevisionIds:[a.id],newRecipeRevisionIds:new Map([[a.id,id(30)],[b.id,id(31)]]),createdAt:"2026-02-01T00:00:00Z"})).toThrow("Circular sub-recipe dependency detected.");
  });
  it("fails closed when a dependency is missing",()=>{
    const broken=recipe(id(24),id(124),1,[{kind:"SUB_RECIPE",recipeRevisionId:id(99),quantity:1,unit:"g"},{kind:"INGREDIENT",ingredientRevisionId:previous.id,quantity:1,unit:"g"}]);
    expect(()=>planIngredientChangeImpact({graph:{ingredients:new Map([[previous.id,previous]]),recipes:new Map([[broken.id,broken]])},previousIngredientRevisionId:previous.id,nextIngredientRevision:next,currentRecipeRevisionIds:[broken.id],newRecipeRevisionIds:new Map([[broken.id,id(30)]]),createdAt:"2026-02-01T00:00:00Z"})).toThrow("A recipe dependency is missing from the graph.");
  });
  it("rejects missing proposed IDs",()=>{
    const direct=recipe(id(25),id(125),1,[{kind:"INGREDIENT",ingredientRevisionId:previous.id,quantity:1,unit:"g"}]);
    expect(()=>planIngredientChangeImpact({graph:{ingredients:new Map([[previous.id,previous]]),recipes:new Map([[direct.id,direct]])},previousIngredientRevisionId:previous.id,nextIngredientRevision:next,currentRecipeRevisionIds:[direct.id],newRecipeRevisionIds:new Map(),createdAt:"2026-02-01T00:00:00Z"})).toThrow("A new revision ID is required for every impacted recipe.");
  });
});
