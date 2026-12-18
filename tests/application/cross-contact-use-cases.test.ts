import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import type { CrossContactRevision } from "../../src/domain/cross-contact/cross-contact";
import { activateCrossContactRecord, createCrossContactRecord, retireCrossContactRecord, reviseCrossContactRecord } from "../../src/application/cross-contact/use-cases";
import { closeDatabase, openAllergenOpsDatabase } from "../../src/infrastructure/persistence/database";
import { AuditRepository, CrossContactRepository, RecipeRepository } from "../../src/infrastructure/persistence/repositories";
import { clearUnlockedVaultKey, setUnlockedVaultKey } from "../../src/infrastructure/persistence/vault-keyring";

describe("cross-contact application workflows", () => {
  let db: IDBDatabase | undefined;
  let dbName = "";

  async function setup() {
    setUnlockedVaultKey(await crypto.subtle.importKey("raw", new Uint8Array(32).fill(9), { name: "AES-GCM" }, true, ["encrypt", "decrypt"]));
    dbName = `allergenops-cross-contact-${crypto.randomUUID()}`;
    db = await openAllergenOpsDatabase(dbName);
    return new CrossContactRepository(db);
  }

  afterEach(async () => {
    clearUnlockedVaultKey();
    if (db) closeDatabase(db);
    if (dbName) {
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.deleteDatabase(dbName);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error("Test database deletion blocked."));
      });
    }
    db = undefined;
    dbName = "";
  });

  function draft(overrides: Partial<CrossContactRevision> = {}): CrossContactRevision {
    return {
      id: crypto.randomUUID(),
      recordId: crypto.randomUUID(),
      version: 1,
      title: "Shared mixer between dough batches",
      scope: "WORKSPACE",
      stage: "PREPARATION",
      source: "SHARED_EQUIPMENT",
      allergenScope: "UNKNOWN",
      allergenIds: [],
      scenario: "The mixer is used for multiple dough types during the same shift.",
      status: "DRAFT",
      createdAt: "2026-12-08T10:00:00.000Z",
      ...overrides
    };
  }

  async function create(repository: CrossContactRepository, revision = draft()) {
    return createCrossContactRecord({
      revision, actorId: "operator-1", eventId: crypto.randomUUID()
    }, { crossContacts: repository, recipes: new RecipeRepository(db!) });
  }

  it("creates a draft with an atomic lifecycle audit event", async () => {
    const repository = await setup();
    const revision = draft();
    await create(repository, revision);
    expect(await repository.getByRevisionId(revision.id)).toEqual(revision);
    expect(await repository.listByRecordId(revision.recordId)).toHaveLength(1);
    const events = await new AuditRepository(db!).listByRevisionId(revision.id);
    expect(events).toHaveLength(1);
    expect(events[0].type).toBe("CROSS_CONTACT_CREATED");
  });

  it("rejects recipe-scoped records when the referenced recipe aggregate does not exist", async () => {
    const repository = await setup();
    const candidate = draft({
      scope: "RECIPE",
      recipeId: crypto.randomUUID()
    });
    await expect(createCrossContactRecord({
      revision: candidate, actorId: "operator-1", eventId: crypto.randomUUID()
    }, { crossContacts: repository, recipes: new RecipeRepository(db!) }))
      .rejects.toMatchObject({ code: "CROSS_CONTACT_RECIPE_NOT_FOUND" });
    expect(await repository.listAll()).toHaveLength(0);
  });

  it("blocks activation until controls, owner and review date are recorded", async () => {
    const repository = await setup();
    const revision = await create(repository);
    await expect(activateCrossContactRecord({
      sourceRevisionId: revision.id, revisionId: crypto.randomUUID(),
      reviewerId: "reviewer-1", eventId: crypto.randomUUID(), reviewedAt: "2026-12-08T11:00:00.000Z"
    }, { crossContacts: repository, recipes: new RecipeRepository(db!) })).rejects.toMatchObject({ code: "CROSS_CONTACT_ACTIVATION_INCOMPLETE" });
    expect(await repository.listByRecordId(revision.recordId)).toHaveLength(1);
  });

  it("activates a complete record as a new immutable revision", async () => {
    const repository = await setup();
    const revision = await create(repository, draft({
      controlMeasures: "Clean and inspect the mixer under the documented procedure.",
      responsiblePerson: "Shift supervisor",
      reviewDueAt: "2027-01-08"
    }));
    const active = await activateCrossContactRecord({
      sourceRevisionId: revision.id, revisionId: crypto.randomUUID(),
      reviewerId: "reviewer-1", eventId: crypto.randomUUID(), reviewedAt: "2026-12-08T11:00:00.000Z"
    }, { crossContacts: repository, recipes: new RecipeRepository(db!) });
    expect(active.status).toBe("ACTIVE");
    expect(active.version).toBe(2);
    expect(await repository.getByRevisionId(revision.id)).toEqual(revision);
    expect(await repository.listByRecordId(revision.recordId)).toHaveLength(2);
  });

  it("moves an active record to REVIEW_REQUIRED when its content is revised", async () => {
    const repository = await setup();
    const initial = await create(repository, draft({
      controlMeasures: "Clean and inspect the mixer.",
      responsiblePerson: "Shift supervisor",
      reviewDueAt: "2027-01-08"
    }));
    const active = await activateCrossContactRecord({
      sourceRevisionId: initial.id, revisionId: crypto.randomUUID(),
      reviewerId: "reviewer-1", eventId: crypto.randomUUID(), reviewedAt: "2026-12-08T11:00:00.000Z"
    }, { crossContacts: repository, recipes: new RecipeRepository(db!) });
    const revised = await reviseCrossContactRecord({
      sourceRevisionId: active.id,
      revisionId: crypto.randomUUID(),
      draft: {
        title: active.title, scope: active.scope, stage: active.stage, source: active.source,
        allergenScope: active.allergenScope, allergenIds: active.allergenIds,
        scenario: "The mixer is shared across dough types and a new product has been introduced.",
        controlMeasures: active.controlMeasures, responsiblePerson: active.responsiblePerson,
        reviewDueAt: active.reviewDueAt
      },
      actorId: "operator-1", eventId: crypto.randomUUID(), createdAt: "2026-12-09T10:00:00.000Z"
    }, { crossContacts: repository, recipes: new RecipeRepository(db!) });
    expect(revised.status).toBe("REVIEW_REQUIRED");
    expect(revised.version).toBe(3);
    expect(revised.reviewedAt).toBeUndefined();
    expect(await repository.getByRevisionId(active.id)).toEqual(active);
  });

  it("retires a record by creating a new revision and preserving its history", async () => {
    const repository = await setup();
    const initial = await create(repository);
    const retired = await retireCrossContactRecord({
      sourceRevisionId: initial.id, revisionId: crypto.randomUUID(),
      actorId: "operator-1", eventId: crypto.randomUUID(), retiredAt: "2026-12-10T10:00:00.000Z"
    }, { crossContacts: repository, recipes: new RecipeRepository(db!) });
    expect(retired.status).toBe("RETIRED");
    expect(retired.version).toBe(2);
    expect(await repository.listByRecordId(initial.recordId)).toHaveLength(2);
  });

  it("allows only one concurrent successor from the same latest revision", async () => {
    const repository = await setup();
    const initial = await create(repository, draft({
      controlMeasures: "Clean and inspect the mixer.",
      responsiblePerson: "Shift supervisor",
      reviewDueAt: "2027-01-08"
    }));
    const transition = () => activateCrossContactRecord({
      sourceRevisionId: initial.id, revisionId: crypto.randomUUID(),
      reviewerId: "reviewer-1", eventId: crypto.randomUUID(), reviewedAt: "2026-12-08T11:00:00.000Z"
    }, { crossContacts: repository, recipes: new RecipeRepository(db!) });
    const results = await Promise.allSettled([transition(), transition()]);
    expect(results.filter(result => result.status === "fulfilled")).toHaveLength(1);
    expect(await repository.listByRecordId(initial.recordId)).toHaveLength(2);
  });
});
