import { crossContactRevisionSchema } from "../../domain/cross-contact/cross-contact.schema";
import type { CrossContactRevision } from "../../domain/cross-contact/cross-contact";
import { ApplicationError, executeApplication } from "../errors";
import type { CrossContactRepositoryPort, RecipeRepositoryPort } from "../ports";
import type { AuditEvent } from "../audit-events";

export type CrossContactDraft = Omit<
  CrossContactRevision,
  "id" | "recordId" | "version" | "status" | "reviewedAt" | "reviewerId" | "createdAt"
>;

export interface CrossContactDependencies {
  crossContacts: CrossContactRepositoryPort;
  recipes: RecipeRepositoryPort;
}

async function assertRecipeScopeExists(draft: Pick<CrossContactDraft, "scope" | "recipeId">, dependencies: CrossContactDependencies): Promise<void> {
  if (draft.scope !== "RECIPE") return;
  const recipes = await dependencies.recipes.listAll();
  const latest = new Map<string, (typeof recipes)[number]>();
  for (const recipe of recipes) {
    const current = latest.get(recipe.recipeId);
    if (!current || recipe.version > current.version) latest.set(recipe.recipeId, recipe);
  }
  const currentRecipe = latest.get(draft.recipeId!);
  if (!currentRecipe || currentRecipe.status === "SUPERSEDED") {
    throw new ApplicationError("A recipe-scoped cross-contact record must reference an existing current recipe.", "CROSS_CONTACT_RECIPE_NOT_FOUND", { recipeId: draft.recipeId });
  }
}

export function createCrossContactRecord(
  input: { revision: CrossContactRevision; actorId: string; eventId: string },
  dependencies: CrossContactDependencies
): Promise<CrossContactRevision> {
  return executeApplication(async () => {
    const parsed = crossContactRevisionSchema.safeParse(input.revision);
    if (!parsed.success || parsed.data.version !== 1 || parsed.data.status !== "DRAFT" ||
        parsed.data.reviewedAt !== undefined || parsed.data.reviewerId !== undefined) {
      throw new ApplicationError(
        "A new cross-contact record must be a valid DRAFT version 1 without review attribution.",
        "INVALID_INITIAL_CROSS_CONTACT_REVISION"
      );
    }
    await assertRecipeScopeExists(parsed.data, dependencies);
    if ((await dependencies.crossContacts.listByRecordId(parsed.data.recordId)).length > 0) {
      throw new ApplicationError("A cross-contact record with this ID already exists.", "CROSS_CONTACT_ALREADY_EXISTS");
    }
    const event: AuditEvent = {
      id: input.eventId,
      type: "CROSS_CONTACT_CREATED",
      revisionId: parsed.data.id,
      reviewerId: input.actorId,
      occurredAt: parsed.data.createdAt
    };
    await dependencies.crossContacts.createWithAudit(parsed.data, event);
    return parsed.data;
  });
}

export function reviseCrossContactRecord(
  input: {
    sourceRevisionId: string;
    revisionId: string;
    draft: CrossContactDraft;
    actorId: string;
    eventId: string;
    createdAt: string;
  },
  dependencies: CrossContactDependencies
): Promise<CrossContactRevision> {
  return executeApplication(async () => {
    const source = await dependencies.crossContacts.getByRevisionId(input.sourceRevisionId);
    if (!source) throw new ApplicationError("Cross-contact revision was not found.", "CROSS_CONTACT_REVISION_NOT_FOUND");
    if (source.status === "RETIRED") {
      throw new ApplicationError("A retired cross-contact record cannot be revised.", "CROSS_CONTACT_RETIRED");
    }
    await assertRecipeScopeExists(input.draft, dependencies);
    const history = await dependencies.crossContacts.listByRecordId(source.recordId);
    const latest = history.reduce((current, item) => item.version > current.version ? item : current, source);
    if (latest.id !== source.id) {
      throw new ApplicationError("Only the latest cross-contact revision can be revised.", "STALE_CROSS_CONTACT_REVISION");
    }
    const next: CrossContactRevision = {
      ...input.draft,
      id: input.revisionId,
      recordId: source.recordId,
      version: source.version + 1,
      status: source.status === "DRAFT" ? "DRAFT" : "REVIEW_REQUIRED",
      createdAt: input.createdAt
    };
    const parsed = crossContactRevisionSchema.safeParse(next);
    if (!parsed.success) {
      throw new ApplicationError("The revised cross-contact record failed validation.", "INVALID_CROSS_CONTACT_REVISION", {
        issues: parsed.error.issues.map(issue => ({ path: issue.path, message: issue.message }))
      });
    }
    const event: AuditEvent = {
      id: input.eventId,
      type: "CROSS_CONTACT_REVISED",
      revisionId: parsed.data.id,
      reviewerId: input.actorId,
      occurredAt: input.createdAt
    };
    await dependencies.crossContacts.createSuccessorWithAudit(parsed.data, event, {
      sourceRevisionId: source.id,
      expectedVersion: source.version,
      expectedStatus: source.status
    });
    return parsed.data;
  });
}

export function activateCrossContactRecord(
  input: { sourceRevisionId: string; revisionId: string; reviewerId: string; eventId: string; reviewedAt: string },
  dependencies: CrossContactDependencies
): Promise<CrossContactRevision> {
  return executeApplication(async () => {
    const source = await dependencies.crossContacts.getByRevisionId(input.sourceRevisionId);
    if (!source) throw new ApplicationError("Cross-contact revision was not found.", "CROSS_CONTACT_REVISION_NOT_FOUND");
    if (source.status !== "DRAFT" && source.status !== "REVIEW_REQUIRED") {
      throw new ApplicationError("Only DRAFT or REVIEW_REQUIRED cross-contact records can be activated.", "CROSS_CONTACT_NOT_ACTIVATABLE");
    }
    await assertRecipeScopeExists(source, dependencies);
    const parsed = crossContactRevisionSchema.safeParse({
      ...source,
      id: input.revisionId,
      version: source.version + 1,
      status: "ACTIVE",
      reviewedAt: input.reviewedAt,
      reviewerId: input.reviewerId
    });
    if (!parsed.success) {
      throw new ApplicationError("The cross-contact record is incomplete and cannot be activated.", "CROSS_CONTACT_ACTIVATION_INCOMPLETE", {
        issues: parsed.error.issues.map(issue => ({ path: issue.path, message: issue.message }))
      });
    }
    const next = parsed.data;
    const event: AuditEvent = {
      id: input.eventId,
      type: "CROSS_CONTACT_ACTIVATED",
      revisionId: next.id,
      reviewerId: input.reviewerId,
      occurredAt: input.reviewedAt
    };
    await dependencies.crossContacts.createSuccessorWithAudit(next, event, {
      sourceRevisionId: source.id,
      expectedVersion: source.version,
      expectedStatus: source.status
    });
    return next;
  });
}

export function retireCrossContactRecord(
  input: { sourceRevisionId: string; revisionId: string; actorId: string; eventId: string; retiredAt: string },
  dependencies: CrossContactDependencies
): Promise<CrossContactRevision> {
  return executeApplication(async () => {
    const source = await dependencies.crossContacts.getByRevisionId(input.sourceRevisionId);
    if (!source) throw new ApplicationError("Cross-contact revision was not found.", "CROSS_CONTACT_REVISION_NOT_FOUND");
    if (source.status === "RETIRED") {
      throw new ApplicationError("This cross-contact record is already retired.", "CROSS_CONTACT_ALREADY_RETIRED");
    }
    const parsed = crossContactRevisionSchema.safeParse({
      ...source,
      id: input.revisionId,
      version: source.version + 1,
      status: "RETIRED",
      reviewedAt: undefined,
      reviewerId: undefined,
      createdAt: input.retiredAt
    });
    if (!parsed.success) {
      throw new ApplicationError("The cross-contact retirement revision failed validation.", "INVALID_CROSS_CONTACT_RETIREMENT");
    }
    const next = parsed.data;
    const event: AuditEvent = {
      id: input.eventId,
      type: "CROSS_CONTACT_RETIRED",
      revisionId: next.id,
      reviewerId: input.actorId,
      occurredAt: input.retiredAt
    };
    await dependencies.crossContacts.createSuccessorWithAudit(next, event, {
      sourceRevisionId: source.id,
      expectedVersion: source.version,
      expectedStatus: source.status
    });
    return next;
  });
}
