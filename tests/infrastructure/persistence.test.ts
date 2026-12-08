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

describe("IndexedDB persistence", () => {
  let db: IDBDatabase;
  let dbName: string;

  beforeEach(async () => {
    dbName = `allergenops-test-${crypto.randomUUID()}`;
    db = await openAllergenOpsDatabase(dbName);
  });

  afterEach(async () => {
    if (db) closeDatabase(db);
    if (dbName) {
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.deleteDatabase(dbName);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error ?? new Error("Failed to delete test database."));
        request.onblocked = () => reject(new Error("Test database deletion was blocked."));
      });
    }
  });

  it("creates all version-one stores and indexes", () => {
    expect([...db.objectStoreNames]).toEqual([
      "auditEvents",
      "ingredientRevisions",
      "metadata",
      "recipeRevisions"
    ]);
    const tx = db.transaction("ingredientRevisions", "readonly");
    expect(tx.objectStore("ingredientRevisions").indexNames.contains("by-ingredient")).toBe(true);
    expect(tx.objectStore("ingredientRevisions").indexNames.contains("by-version")).toBe(true);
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
});
