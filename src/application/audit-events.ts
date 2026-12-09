import type { ReviewEvent } from "../domain/workflow/review-workflow";

export interface LifecycleAuditEvent {
  id: string;
  revisionId: string;
  reviewerId: string;
  occurredAt: string;
  type:
    | "INGREDIENT_CREATED"
    | "RECIPE_CREATED"
    | "RECIPE_RECALCULATED"
    | "RECIPE_REVISED"
    | "INGREDIENT_CHANGE_IMPACT_APPLIED"
    | "CROSS_CONTACT_CREATED"
    | "CROSS_CONTACT_REVISED"
    | "CROSS_CONTACT_ACTIVATED"
    | "CROSS_CONTACT_RETIRED";
}

export type AuditEvent = ReviewEvent | LifecycleAuditEvent;
