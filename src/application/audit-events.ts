import type { ReviewEvent } from "../domain/workflow/review-workflow";

export interface LifecycleAuditEvent {
  id: string;
  revisionId: string;
  reviewerId: string;
  occurredAt: string;
  type:
    | "INGREDIENT_CREATED"
    | "INGREDIENT_REVISED"
    | "RECIPE_CREATED"
    | "RECIPE_RECALCULATED"
    | "INGREDIENT_CHANGE_IMPACT_APPLIED";
}

export type AuditEvent = ReviewEvent | LifecycleAuditEvent;
