import {ALLERGEN_IDS,type AllergenId} from "../allergens/catalog";
import {summarizeAllergenStates,type AllergenAssertion,type AllergenState} from "../allergens/allergen-state";
import {DomainError} from "../shared/domain-error";
import type {IngredientRevision} from "../ingredients/ingredient";
import type {RecipeRevision} from "./recipe";
export const RECIPE_CALCULATION_VERSION=3;
export interface RecipeGraph{ingredients:ReadonlyMap<string,IngredientRevision>;recipes:ReadonlyMap<string,RecipeRevision>}
export interface AggregatedAllergen{allergenId:AllergenId;state:AllergenState;sourceRevisionIds:readonly string[]}
export interface AggregationResult{assertions:readonly AggregatedAllergen[];unresolvedDependencyIds:readonly string[]}
export function aggregateRecipeAllergens(rootId:string,graph:RecipeGraph):AggregationResult{
 const states=new Map<AllergenId,AllergenState[]>(),sources=new Map<AllergenId,Set<string>>(),unresolved=new Set<string>(),active=new Set<string>(),visited=new Set<string>();
 for(const id of ALLERGEN_IDS){states.set(id,[]);sources.set(id,new Set())}
 const add=(a:AllergenAssertion,source:string)=>{states.get(a.allergenId)!.push(a.state);sources.get(a.allergenId)!.add(source)};
 const visit=(id:string):void=>{if(active.has(id))throw new DomainError("Circular sub-recipe dependency detected.","RECIPE_CYCLE",{recipeRevisionId:id});if(visited.has(id))return;const recipe=graph.recipes.get(id);if(!recipe){unresolved.add(id);return}active.add(id);for(const line of recipe.lines){if(line.kind==="INGREDIENT"){const ing=graph.ingredients.get(line.ingredientRevisionId);if(!ing){unresolved.add(line.ingredientRevisionId);continue}if(ing.status==="VERIFIED"){for(const a of ing.assertions)add(a,ing.id);const declared=new Set(ing.assertions.map(a=>a.allergenId));for(const allergenId of ALLERGEN_IDS)if(!declared.has(allergenId)){states.get(allergenId)!.push("UNKNOWN");sources.get(allergenId)!.add(ing.id)}}else{for(const allergenId of ALLERGEN_IDS){states.get(allergenId)!.push("UNKNOWN");sources.get(allergenId)!.add(ing.id)}}}else visit(line.recipeRevisionId)}active.delete(id);visited.add(id)};
 visit(rootId);const assertions=ALLERGEN_IDS.map(allergenId=>{const category=states.get(allergenId)!;if(unresolved.size)category.push("UNKNOWN");return{allergenId,state:summarizeAllergenStates(category),sourceRevisionIds:[...sources.get(allergenId)!].sort()}});return{assertions,unresolvedDependencyIds:[...unresolved].sort()};
}
