import { ALLERGEN_IDS } from "../allergens/catalog";
import type { IngredientRevision } from "../ingredients/ingredient";
import type { RecipeRevision } from "../recipes/recipe";
import { assertRecipeCanBeApproved, type ApprovalContext } from "../recipes/approval";
import { DomainError } from "../shared/domain-error";

export interface ReviewActor {
  reviewerId: string;
  reviewedAt: string;
}

export interface ReviewEventBase {
  id: string;
  revisionId: string;
  reviewerId: string;
  occurredAt: string;
}

export type ReviewEvent =
  | (ReviewEventBase & { type: "INGREDIENT_VERIFIED" })
  | (ReviewEventBase & { type: "INGREDIENT_REJECTED"; reason: string })
  | (ReviewEventBase & { type: "RECIPE_SUBMITTED" })
  | (ReviewEventBase & { type: "RECIPE_APPROVED" })
  | (ReviewEventBase & { type: "RECIPE_REJECTED"; reason: string });

export interface ReviewResult<T> {
  revision: T;
  event: ReviewEvent;
}

function assertActor(actor: ReviewActor, eventId: string, revisionId: string): void {
  if (!actor.reviewerId.trim()) throw new DomainError("A reviewer ID is required.", "MISSING_REVIEWER");
  if (!Number.isFinite(Date.parse(actor.reviewedAt)) || !actor.reviewedAt.includes("T")) {
    throw new DomainError("A valid review timestamp is required.", "INVALID_REVIEW_TIMESTAMP");
  }
  if (!eventId.trim() || eventId === revisionId) {
    throw new DomainError("A distinct review event ID is required.", "INVALID_REVIEW_EVENT_ID");
  }
}

function assertReason(reason: string): void {
  if (!reason.trim()) throw new DomainError("A rejection reason is required.", "MISSING_REJECTION_REASON");
  if (reason.trim().length > 2000) throw new DomainError("Rejection reason exceeds 2000 characters.", "REJECTION_REASON_TOO_LONG");
}

function assertReviewableIngredient(revision: IngredientRevision): void {
  if (revision.status !== "UNVERIFIED" && revision.status !== "REVIEW_REQUIRED") {
    throw new DomainError("Only unverified or review-required ingredient revisions can be reviewed.", "INVALID_INGREDIENT_REVIEW_STATE", { status: revision.status });
  }
}

export function verifyIngredientRevision(
  revision: IngredientRevision,
  actor: ReviewActor,
  eventId: string
): ReviewResult<IngredientRevision> {
  assertActor(actor, eventId, revision.id);
  assertReviewableIngredient(revision);
  if (revision.assertions.length !== ALLERGEN_IDS.length) {
    throw new DomainError("Ingredient verification requires an explicit assertion for all 14 regulated allergens.", "INCOMPLETE_INGREDIENT_ASSERTIONS");
  }
  for (const assertion of revision.assertions) {
    if (!assertion.sourceId?.trim() || !assertion.evidenceScope?.trim()) {
      throw new DomainError("Every allergen assertion requires a source and evidence scope before verification.", "INCOMPLETE_ALLERGEN_EVIDENCE", { allergenId: assertion.allergenId });
    }
  }
  const verified: IngredientRevision = {
    ...revision,
    status: "VERIFIED",
    verifiedAt: actor.reviewedAt,
    assertions: revision.assertions.map(assertion => ({
      ...assertion,
      verifiedAt: actor.reviewedAt,
      reviewerId: actor.reviewerId
    }))
  };
  return {
    revision: verified,
    event: { id: eventId, type: "INGREDIENT_VERIFIED", revisionId: revision.id, reviewerId: actor.reviewerId, occurredAt: actor.reviewedAt }
  };
}

export function rejectIngredientRevision(
  revision: IngredientRevision,
  actor: ReviewActor,
  eventId: string,
  reason: string
): ReviewResult<IngredientRevision> {
  assertActor(actor, eventId, revision.id);
  assertReviewableIngredient(revision);
  assertReason(reason);
  const rejected: IngredientRevision = { ...revision, status: "REJECTED", verifiedAt: undefined };
  return {
    revision: rejected,
    event: { id: eventId, type: "INGREDIENT_REJECTED", revisionId: revision.id, reviewerId: actor.reviewerId, occurredAt: actor.reviewedAt, reason: reason.trim() }
  };
}

export interface RecipeSubmissionContext {
  calculationVersion: number;
  unresolvedDependencyIds: readonly string[];
}

export function submitRecipeForReview(
  revision: RecipeRevision,
  actor: ReviewActor,
  eventId: string,
  context: RecipeSubmissionContext
): ReviewResult<RecipeRevision> {
  assertActor(actor, eventId, revision.id);
  if (revision.status !== "DRAFT") {
    throw new DomainError("Only draft recipe revisions can be submitted for review.", "INVALID_RECIPE_SUBMISSION_STATE", { status: revision.status });
  }
  if (context.unresolvedDependencyIds.length) {
    throw new DomainError("A recipe with unresolved dependencies cannot be submitted.", "UNRESOLVED_DEPENDENCIES", { ids: context.unresolvedDependencyIds });
  }
  if (revision.calculationVersion !== context.calculationVersion) {
    throw new DomainError("Recipe calculation is stale and must be refreshed before submission.", "STALE_CALCULATION");
  }
  if (revision.calculatedAssertions.length !== ALLERGEN_IDS.length) {
    throw new DomainError("A complete 14-category calculation is required before submission.", "INCOMPLETE_CALCULATION");
  }
  const submitted: RecipeRevision = { ...revision, status: "REVIEW_REQUIRED" };
  return {
    revision: submitted,
    event: { id: eventId, type: "RECIPE_SUBMITTED", revisionId: revision.id, reviewerId: actor.reviewerId, occurredAt: actor.reviewedAt }
  };
}

export function approveRecipeRevision(
  revision: RecipeRevision,
  actor: ReviewActor,
  eventId: string,
  context: ApprovalContext
): ReviewResult<RecipeRevision> {
  assertActor(actor, eventId, revision.id);
  if (revision.status !== "REVIEW_REQUIRED") {
    throw new DomainError("Only recipe revisions awaiting review can be approved.", "INVALID_RECIPE_APPROVAL_STATE", { status: revision.status });
  }
  assertRecipeCanBeApproved(revision, context);
  const approved: RecipeRevision = { ...revision, status: "APPROVED" };
  return {
    revision: approved,
    event: { id: eventId, type: "RECIPE_APPROVED", revisionId: revision.id, reviewerId: actor.reviewerId, occurredAt: actor.reviewedAt }
  };
}

export function rejectRecipeRevision(
  revision: RecipeRevision,
  actor: ReviewActor,
  eventId: string,
  reason: string
): ReviewResult<RecipeRevision> {
  assertActor(actor, eventId, revision.id);
  if (revision.status !== "REVIEW_REQUIRED") {
    throw new DomainError("Only recipe revisions awaiting review can be rejected.", "INVALID_RECIPE_REJECTION_STATE", { status: revision.status });
  }
  assertReason(reason);
  const rejected: RecipeRevision = { ...revision, status: "REJECTED" };
  return {
    revision: rejected,
    event: { id: eventId, type: "RECIPE_REJECTED", revisionId: revision.id, reviewerId: actor.reviewerId, occurredAt: actor.reviewedAt, reason: reason.trim() }
  };
}
