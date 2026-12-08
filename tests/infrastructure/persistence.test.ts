import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ALLERGEN_IDS } from "../../src/domain/allergens/catalog";
import type { IngredientRevision } from "../../src/domain/ingredients/ingredient";
import { verifyIngredientRevision, rejectIngredientRevision } from "../../src/domain/workflow/review-workflow";
import { openAllergenOpsDatabase, closeDatabase } from "../../src/infrastructure/persistence/database";
import { AuditRepository, IngredientRepository } from "../../src/infrastructure/persistence/repositories";

const actor = {
  reviewerId: "reviewer-test",
  reviewedAt: "2026-12-08T12:00:00.000Z"
};

function ingredientRevision(id: string, ingredientId: string): IngredientRevision {
  return {
    id,
    ingredientId,
    version: 1,
    name: "Test flour",
    composition: "Wheat flour",
    assertions: ALLERGEN_IDS.map(allergenId => ({
      allergenId,
      state: "UNKNOWN" as const,
      sourceId: "supplier-specification",
      evidenceScope: "ingredient-composition"
    })),
    status: "UNVERIFIED",
    evidenceIds: [],
    createdAt: "2026-12-08T11:00:00.000Z"
  };
}

function deleteDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error("Failed to delete test database."));
    request.onblocked = () => reject(new Error("Test database deletion was blocked."));
  });
}

describe("IndexedDB persistence", () => {
  let db: IDBDatabase;
  let dbName: string;

  beforeEach(async () => {
    dbName = `allergenops-test-${crypto.randomUUID()}`;
    db = await openAllergenOpsDatabase(dbName);
  });

  afterEach(async () => {
    if (db) closeDatabase(db);
    if (dbName) await deleteDatabase(dbName);
  });

  it("creates the version-two schema and migration metadata", async () => {
    expect(db.version).toBe(2);
    expect([...db.objectStoreNames]).toEqual([
      "auditEvents",
      "ingredientRevisions",
      "metadata",
      "recipeRevisions"
    ]);
    const tx = db.transaction(["ingredientRevisions", "auditEvents", "metadata"], "readonly");
    expect(tx.objectStore("ingredientRevisions").indexNames.contains("by-ingredient")).toBe(true);
    expect(tx.objectStore("ingredientRevisions").indexNames.contains("by-version")).toBe(true);
    expect(tx.objectStore("auditEvents").indexNames.contains("by-reviewer")).toBe(true);
    const metadataRequest = tx.objectStore("metadata").get("schemaVersion");
    const metadata = await new Promise<{ key: string; value: number }>((resolve, reject) => {
      metadataRequest.onsuccess = () => resolve(metadataRequest.result);
      metadataRequest.onerror = () => reject(metadataRequest.error);
    });
    expect(metadata.value).toBe(2);
  });

  it("persists records across a database close and reopen", async () => {
    const initial = ingredientRevision(crypto.randomUUID(), crypto.randomUUID());
    await new IngredientRepository(db).save(initial);
    closeDatabase(db);

    db = await openAllergenOpsDatabase(dbName);

    expect(await new IngredientRepository(db).getByRevisionId(initial.id)).toEqual(initial);
  });

  it("rejects corrupted records when reading from IndexedDB", async () => {
    const initial = ingredientRevision(crypto.randomUUID(), crypto.randomUUID());
    const tx = db.transaction("ingredientRevisions", "readwrite");
    tx.objectStore("ingredientRevisions").put({ ...initial, name: "" });
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });

    await expect(new IngredientRepository(db).getByRevisionId(initial.id))
      .rejects.toThrow("Ingredient revision failed persistence validation");
  });

  it("persists an ingredient review and its audit event atomically", async () => {
    const repository = new IngredientRepository(db);
    const initial = ingredientRevision(crypto.randomUUID(), crypto.randomUUID());
    await repository.save(initial);
    const result = verifyIngredientRevision(initial, actor, crypto.randomUUID());

    await repository.persistReview(result);

    expect((await repository.getByRevisionId(initial.id))?.status).toBe("VERIFIED");
    const events = await new AuditRepository(db).listByRevisionId(initial.id);
    expect(events).toHaveLength(1);
    expect(events[0]?.type).toBe("INGREDIENT_VERIFIED");
    expect(await new AuditRepository(db).listByReviewerId(actor.reviewerId)).toHaveLength(1);
  });

  it("rolls back a revision write when its audit event cannot be appended", async () => {
    const repository = new IngredientRepository(db);
    const first = ingredientRevision(crypto.randomUUID(), crypto.randomUUID());
    await repository.save(first);
    const firstResult = verifyIngredientRevision(first, actor, crypto.randomUUID());
    await repository.persistReview(firstResult);

    const second = ingredientRevision(crypto.randomUUID(), crypto.randomUUID());
    await repository.save(second);
    const duplicateEvent = rejectIngredientRevision(second, actor, firstResult.event.id, "Supplier evidence rejected.");

    await expect(repository.persistReview(duplicateEvent)).rejects.toBeTruthy();
    expect((await repository.getByRevisionId(second.id))?.status).toBe("UNVERIFIED");
    expect(await new AuditRepository(db).listByRevisionId(second.id)).toHaveLength(0);
  });

  it("does not overwrite an existing immutable revision", async () => {
    const repository = new IngredientRepository(db);
    const initial = ingredientRevision(crypto.randomUUID(), crypto.randomUUID());
    await repository.save(initial);

    await expect(repository.save({ ...initial, name: "Silently replaced" })).rejects.toBeTruthy();
    expect((await repository.getByRevisionId(initial.id))?.name).toBe(initial.name);
  });
});
