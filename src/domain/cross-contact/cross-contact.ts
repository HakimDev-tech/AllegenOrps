import type { AllergenId } from "../allergens/catalog";

export type CrossContactStatus = "DRAFT" | "ACTIVE" | "REVIEW_REQUIRED" | "RETIRED";
export type CrossContactScope = "WORKSPACE" | "RECIPE";
export type CrossContactStage =
  | "RECEIVING"
  | "STORAGE"
  | "PREPARATION"
  | "BAKING"
  | "DISPLAY"
  | "SERVICE"
  | "CLEANING"
  | "TRANSPORT";
export type CrossContactSource =
  | "SHARED_EQUIPMENT"
  | "UTENSILS"
  | "SURFACES"
  | "STORAGE"
  | "HANDLING"
  | "AIRBORNE_DUST"
  | "OTHER";
export type CrossContactAllergenScope = "SPECIFIC" | "ALL_ALLERGENS" | "UNKNOWN";

export interface CrossContactRevision {
  id: string;
  recordId: string;
  version: number;
  title: string;
  scope: CrossContactScope;
  recipeId?: string;
  stage: CrossContactStage;
  source: CrossContactSource;
  location?: string;
  allergenScope: CrossContactAllergenScope;
  allergenIds: readonly AllergenId[];
  scenario: string;
  controlMeasures?: string;
  responsiblePerson?: string;
  reviewDueAt?: string;
  evidenceReference?: string;
  status: CrossContactStatus;
  reviewedAt?: string;
  reviewerId?: string;
  createdAt: string;
}
