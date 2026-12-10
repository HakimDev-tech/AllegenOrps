export const ENGLAND_PROFILE={id:"GB-ENG-FSA-14",jurisdiction:"England",version:1,status:"initial-review-required"} as const;
export const ALLERGENS=[
{id:"CEREALS_CONTAINING_GLUTEN",label:"Cereals containing gluten",preserveSubtype:true},
{id:"CRUSTACEANS",label:"Crustaceans",preserveSubtype:false},
{id:"EGGS",label:"Eggs",preserveSubtype:false},
{id:"FISH",label:"Fish",preserveSubtype:false},
{id:"PEANUTS",label:"Peanuts",preserveSubtype:false},
{id:"SOYBEANS",label:"Soybeans",preserveSubtype:false},
{id:"MILK",label:"Milk",preserveSubtype:false},
{id:"NUTS",label:"Nuts",preserveSubtype:true},
{id:"CELERY",label:"Celery",preserveSubtype:false},
{id:"MUSTARD",label:"Mustard",preserveSubtype:false},
{id:"SESAME",label:"Sesame",preserveSubtype:false},
{id:"SULPHUR_DIOXIDE_SULPHITES",label:"Sulphur dioxide / sulphites",preserveSubtype:false},
{id:"LUPIN",label:"Lupin",preserveSubtype:false},
{id:"MOLLUSCS",label:"Molluscs",preserveSubtype:false}
] as const;
export type AllergenId=typeof ALLERGENS[number]["id"];
export const ALLERGEN_IDS=ALLERGENS.map(x=>x.id) as readonly AllergenId[];
export function isAllergenId(value:string):value is AllergenId{return ALLERGENS.some(x=>x.id===value);}