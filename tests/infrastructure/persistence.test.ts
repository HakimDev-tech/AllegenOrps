import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ALLERGEN_IDS } from "../../src/domain/allergens/catalog";
import type { IngredientRevision } from "../../src/domain/ingredients/ingredient";
import type { RecipeRevision } from "../../src/domain/recipes/recipe";
import { verifyIngredientRevision, rejectIngredientRevision } from "../../src/domain/workflow/review-workflow";
import { createDurableWriteTransaction, openAllergenOpsDatabase, closeDatabase } from "../../src/infrastructure/persistence/database";
import { AuditRepository, IngredientRepository, RecipeRepository } from "../../src/infrastructure/persistence/repositories";
import { verifyAuditChain } from "../../src/infrastructure/persistence/audit-integrity";
import { clearUnlockedVaultKey, setUnlockedVaultKey } from "../../src/infrastructure/persistence/vault-keyring";

const actor = { reviewerId: "reviewer-test", reviewedAt: "2026-12-08T12:00:00.000Z" };

function ingredientRevision(id: string, ingredientId: string): IngredientRevision {
  return {
    id, ingredientId, version: 1, name: "Test flour", composition: "Wheat flour",
    assertions: ALLERGEN_IDS.map(allergenId => ({
      allergenId, state: "UNKNOWN" as const, sourceId: "supplier-specification",
      evidenceScope: "ingredient-composition"
    })),
    status: "UNVERIFIED", evidenceIds: [], createdAt: "2026-12-08T11:00:00.000Z"
  };
}

function recipeRevision(id: string, recipeId: string, ingredientId: string): RecipeRevision {
  return {
    id, recipeId, version: 1, name: "Test bread",
    lines: [{ kind: "INGREDIENT", ingredientRevisionId: ingredientId, quantity: 1, unit: "kg" }],
    status: "DRAFT", calculatedAssertions: [], calculationVersion: 1,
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
    setUnlockedVaultKey(await crypto.subtle.importKey("raw", new Uint8Array(32).fill(9), { name: "AES-GCM" }, true, ["encrypt", "decrypt"]));
    dbName = `allergenops-test-${crypto.randomUUID()}`;
    db = await openAllergenOpsDatabase(dbName);
  });

  afterEach(async () => {
    clearUnlockedVaultKey();
    if (db) closeDatabase(db);
    if (dbName) await deleteDatabase(dbName);
  });

  it("requests strict durability for operational writes", () => {
    const tx = createDurableWriteTransaction(db, ["ingredientRevisions", "auditEvents"]);
    expect(tx.mode).toBe("readwrite");
    expect(tx.durability).toBe("strict");
    tx.abort();
  });

  it("creates the version-five schema and migration metadata", async () => {
    expect(db.version).toBe(5);
    expect([...db.objectStoreNames]).toEqual(["auditChain", "auditEvents", "crossContactRevisions", "ingredientRevisions", "metadata", "operators", "recipeRevisions", "workspaceVault"]);
    const tx = db.transaction(["ingredientRevisions", "auditEvents", "metadata"], "readonly");
    expect(tx.objectStore("ingredientRevisions").indexNames.contains("by-ingredient")).toBe(true);
    expect(tx.objectStore("ingredientRevisions").indexNames.contains("by-version")).toBe(true);
    expect(tx.objectStore("auditEvents").indexNames.contains("by-reviewer")).toBe(true);
    const metadataRequest = tx.objectStore("metadata").get("schemaVersion");
    const metadata = await new Promise<{ key: string; value: number }>((resolve, reject) => {
      metadataRequest.onsuccess = () => resolve(metadataRequest.result);
      metadataRequest.onerror = () => reject(metadataRequest.error);
    });
    expect(metadata.value).toBe(5);
  });

  it("upgrades a version-one database without deleting existing records", async () => {
    const legacyRecord = ingredientRevision(crypto.randomUUID(), crypto.randomUUID());
    closeDatabase(db);
    await deleteDatabase(dbName);
    const legacyRequest = indexedDB.open(dbName, 1);
    legacyRequest.onupgradeneeded = () => {
      const legacy = legacyRequest.result;
      const ingredients = legacy.createObjectStore("ingredientRevisions", { keyPath: "id" });
      ingredients.createIndex("by-ingredient", "ingredientId", { unique: false });
      ingredients.createIndex("by-status", "status", { unique: false });
      ingredients.createIndex("by-version", ["ingredientId", "version"], { unique: true });
      const recipes = legacy.createObjectStore("recipeRevisions", { keyPath: "id" });
      recipes.createIndex("by-recipe", "recipeId", { unique: false });
      recipes.createIndex("by-status", "status", { unique: false });
      recipes.createIndex("by-version", ["recipeId", "version"], { unique: true });
      const audit = legacy.createObjectStore("auditEvents", { keyPath: "id" });
      audit.createIndex("by-revision", "revisionId", { unique: false });
      audit.createIndex("by-type", "type", { unique: false });
      audit.createIndex("by-time", "occurredAt", { unique: false });
      legacy.createObjectStore("metadata", { keyPath: "key" });
    };
    const legacyDb = await new Promise<IDBDatabase>((resolve, reject) => {
      legacyRequest.onsuccess = () => resolve(legacyRequest.result);
      legacyRequest.onerror = () => reject(legacyRequest.error);
    });
    const write = legacyDb.transaction("ingredientRevisions", "readwrite");
    write.objectStore("ingredientRevisions").add(legacyRecord);
    await new Promise<void>((resolve, reject) => {
      write.oncomplete = () => resolve();
      write.onerror = () => reject(write.error);
      write.onabort = () => reject(write.error);
    });
    legacyDb.close();
    db = await openAllergenOpsDatabase(dbName);
    expect(db.version).toBe(5);
    expect(db.transaction("auditEvents", "readonly").objectStore("auditEvents").indexNames.contains("by-reviewer")).toBe(true);
    expect(db.transaction("crossContactRevisions", "readonly").objectStore("crossContactRevisions").indexNames.contains("by-record")).toBe(true);
    expect(await new IngredientRepository(db).getByRevisionId(legacyRecord.id)).toEqual(legacyRecord);
  });


  it("upgrades an existing version-two workspace to v5 without losing records", async () => {
    const legacyRecord = ingredientRevision(crypto.randomUUID(), crypto.randomUUID());
    closeDatabase(db);
    await deleteDatabase(dbName);
    const request = indexedDB.open(dbName, 2);
    request.onupgradeneeded = () => {
      const legacy = request.result;
      const ingredients = legacy.createObjectStore("ingredientRevisions", { keyPath: "id" });
      ingredients.createIndex("by-ingredient", "ingredientId", { unique: false });
      ingredients.createIndex("by-status", "status", { unique: false });
      ingredients.createIndex("by-version", ["ingredientId", "version"], { unique: true });
      const recipes = legacy.createObjectStore("recipeRevisions", { keyPath: "id" });
      recipes.createIndex("by-recipe", "recipeId", { unique: false });
      recipes.createIndex("by-status", "status", { unique: false });
      recipes.createIndex("by-version", ["recipeId", "version"], { unique: true });
      const audit = legacy.createObjectStore("auditEvents", { keyPath: "id" });
      audit.createIndex("by-revision", "revisionId", { unique: false });
      audit.createIndex("by-type", "type", { unique: false });
      audit.createIndex("by-time", "occurredAt", { unique: false });
      audit.createIndex("by-reviewer", "reviewerId", { unique: false });
      const metadata = legacy.createObjectStore("metadata", { keyPath: "key" });
      metadata.put({ key: "schemaVersion", value: 2 });
    };
    const legacyDb = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const write = legacyDb.transaction("ingredientRevisions", "readwrite");
    write.objectStore("ingredientRevisions").add(legacyRecord);
    await new Promise<void>((resolve, reject) => {
      write.oncomplete = () => resolve();
      write.onerror = () => reject(write.error);
      write.onabort = () => reject(write.error);
    });
    legacyDb.close();

    db = await openAllergenOpsDatabase(dbName);
    expect(db.version).toBe(5);
    expect(db.objectStoreNames.contains("crossContactRevisions")).toBe(true);
    const metadataTx = db.transaction("metadata", "readonly");
    const marker = await new Promise<{ key: string; value: number }>((resolve, reject) => {
      const lookup = metadataTx.objectStore("metadata").get("schemaVersion");
      lookup.onsuccess = () => resolve(lookup.result);
      lookup.onerror = () => reject(lookup.error);
    });
    expect(marker.value).toBe(5);
    expect(await new IngredientRepository(db).getByRevisionId(legacyRecord.id)).toEqual(legacyRecord);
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
    await repository.persistReview(result, "UNVERIFIED");
    expect((await repository.getByRevisionId(initial.id))?.status).toBe("VERIFIED");
    const events = await new AuditRepository(db).listByRevisionId(initial.id);
    expect(events).toHaveLength(1);
    expect((await verifyAuditChain(db)).valid).toBe(true);
    const tamper = db.transaction("auditEvents", "readwrite");
    const tamperDone = new Promise<void>((resolve, reject) => { tamper.oncomplete = () => resolve(); tamper.onabort = () => reject(tamper.error); });
    const eventRequest = tamper.objectStore("auditEvents").get(events[0].id);
    eventRequest.onsuccess = () => tamper.objectStore("auditEvents").put({ ...eventRequest.result, reviewerId: "tampered-operator" });
    await tamperDone;
    expect((await verifyAuditChain(db)).valid).toBe(false);
    expect(events[0]?.type).toBe("INGREDIENT_VERIFIED");
    expect(await new AuditRepository(db).listByReviewerId(actor.reviewerId)).toHaveLength(0);
  });

  it("rolls back a revision write when its audit event cannot be appended", async () => {
    const repository = new IngredientRepository(db);
    const first = ingredientRevision(crypto.randomUUID(), crypto.randomUUID());
    await repository.save(first);
    const firstResult = verifyIngredientRevision(first, actor, crypto.randomUUID());
    await repository.persistReview(firstResult, "UNVERIFIED");
    const second = ingredientRevision(crypto.randomUUID(), crypto.randomUUID());
    await repository.save(second);
    const duplicateEvent = rejectIngredientRevision(second, actor, firstResult.event.id, "Supplier evidence rejected.");
    await expect(repository.persistReview(duplicateEvent, "UNVERIFIED")).rejects.toBeTruthy();
    expect((await repository.getByRevisionId(second.id))?.status).toBe("UNVERIFIED");
    expect(await new AuditRepository(db).listByRevisionId(second.id)).toHaveLength(0);
  });

  it("rejects a review based on a stale expected status without writing an audit event", async () => {
    const repository = new IngredientRepository(db);
    const initial = ingredientRevision(crypto.randomUUID(), crypto.randomUUID());
    await repository.save(initial);
    const result = verifyIngredientRevision(initial, actor, crypto.randomUUID());
    await expect(repository.persistReview(result, "REVIEW_REQUIRED"))
      .rejects.toThrow("Review conflict: the revision status changed after it was read.");
    expect((await repository.getByRevisionId(initial.id))?.status).toBe("UNVERIFIED");
    expect(await new AuditRepository(db).listByRevisionId(initial.id)).toHaveLength(0);
  });

  it("persists an ingredient change-impact set and audit event atomically", async () => {
    const ingredients = new IngredientRepository(db);
    const recipes = new RecipeRepository(db);
    const previous = ingredientRevision(crypto.randomUUID(), crypto.randomUUID());
    const sourceRecipe = recipeRevision(crypto.randomUUID(), crypto.randomUUID(), previous.id);
    await ingredients.save(previous);
    await recipes.save(sourceRecipe);
    const next = { ...previous, id: crypto.randomUUID(), version: 2, createdAt: actor.reviewedAt };
    const proposedRecipe: RecipeRevision = {
      ...sourceRecipe, id: crypto.randomUUID(), version: 2,
      lines: [{ kind: "INGREDIENT", ingredientRevisionId: next.id, quantity: 1, unit: "kg" }],
      status: "REVIEW_REQUIRED", calculatedAssertions: [], createdAt: actor.reviewedAt
    };
    const event = {
      id: crypto.randomUUID(), type: "INGREDIENT_CHANGE_IMPACT_APPLIED" as const,
      revisionId: next.id, reviewerId: actor.reviewerId, occurredAt: actor.reviewedAt
    };

    await ingredients.persistChangeImpact({
      previousRevisionId: previous.id, expectedVersion: previous.version, expectedStatus: previous.status,
      nextIngredient: next,
      expectedRecipeGraph: [{
        id: sourceRecipe.id, recipeId: sourceRecipe.recipeId, version: sourceRecipe.version,
        status: sourceRecipe.status, lines: sourceRecipe.lines
      }],
      expectedRecipes: [{ id: sourceRecipe.id, recipeId: sourceRecipe.recipeId, version: sourceRecipe.version, status: sourceRecipe.status }],
      recipeRevisions: [proposedRecipe], event
    });

    expect(await ingredients.getByRevisionId(next.id)).toEqual(next);
    expect(await recipes.getByRevisionId(proposedRecipe.id)).toEqual(proposedRecipe);
    expect((await new AuditRepository(db).listByRevisionId(next.id))[0]?.type).toBe("INGREDIENT_CHANGE_IMPACT_APPLIED");
  });

  it("rejects inconsistent change-impact preconditions before opening a transaction", async () => {
    const ingredients = new IngredientRepository(db);
    const recipes = new RecipeRepository(db);
    const previous = ingredientRevision(crypto.randomUUID(), crypto.randomUUID());
    const sourceRecipe = recipeRevision(crypto.randomUUID(), crypto.randomUUID(), previous.id);
    await ingredients.save(previous);
    await recipes.save(sourceRecipe);
    const next = { ...previous, id: crypto.randomUUID(), version: 2, createdAt: actor.reviewedAt };
    const proposedRecipe: RecipeRevision = {
      ...sourceRecipe, id: crypto.randomUUID(), version: 2,
      lines: [{ kind: "INGREDIENT", ingredientRevisionId: next.id, quantity: 1, unit: "kg" }],
      status: "REVIEW_REQUIRED", calculatedAssertions: [], createdAt: actor.reviewedAt
    };
    const event = {
      id: crypto.randomUUID(), type: "INGREDIENT_CHANGE_IMPACT_APPLIED" as const,
      revisionId: next.id, reviewerId: actor.reviewerId, occurredAt: actor.reviewedAt
    };

    await expect(ingredients.persistChangeImpact({
      previousRevisionId: previous.id, expectedVersion: previous.version, expectedStatus: previous.status,
      nextIngredient: next,
      expectedRecipeGraph: [{
        id: sourceRecipe.id, recipeId: sourceRecipe.recipeId, version: sourceRecipe.version,
        status: sourceRecipe.status, lines: sourceRecipe.lines
      }],
      expectedRecipes: [{ id: sourceRecipe.id, recipeId: sourceRecipe.recipeId, version: 999, status: sourceRecipe.status }],
      recipeRevisions: [proposedRecipe], event
    })).rejects.toThrow("Change-impact preconditions and proposed revisions are inconsistent.");

    expect(await ingredients.getByRevisionId(next.id)).toBeUndefined();
    expect(await recipes.getByRevisionId(proposedRecipe.id)).toBeUndefined();
    expect(await new AuditRepository(db).listByRevisionId(next.id)).toHaveLength(0);
  });

  it("rejects ingredient propagation when the recipe graph changed after planning", async () => {
    const ingredients = new IngredientRepository(db);
    const recipes = new RecipeRepository(db);
    const previous = ingredientRevision(crypto.randomUUID(), crypto.randomUUID());
    const sourceRecipe = recipeRevision(crypto.randomUUID(), crypto.randomUUID(), previous.id);
    await ingredients.save(previous);
    await recipes.save(sourceRecipe);

    const next = { ...previous, id: crypto.randomUUID(), version: 2, createdAt: actor.reviewedAt };
    const proposedRecipe: RecipeRevision = {
      ...sourceRecipe, id: crypto.randomUUID(), version: 2,
      lines: [{ kind: "INGREDIENT", ingredientRevisionId: next.id, quantity: 1, unit: "kg" }],
      status: "REVIEW_REQUIRED", calculatedAssertions: [], createdAt: actor.reviewedAt
    };
    const event = {
      id: crypto.randomUUID(), type: "INGREDIENT_CHANGE_IMPACT_APPLIED" as const,
      revisionId: next.id, reviewerId: actor.reviewerId, occurredAt: actor.reviewedAt
    };

    const lateRecipe = recipeRevision(crypto.randomUUID(), crypto.randomUUID(), previous.id);
    await recipes.save(lateRecipe);

    await expect(ingredients.persistChangeImpact({
      previousRevisionId: previous.id,
      expectedVersion: previous.version,
      expectedStatus: previous.status,
      nextIngredient: next,
      expectedRecipeGraph: [{
        id: sourceRecipe.id, recipeId: sourceRecipe.recipeId, version: sourceRecipe.version,
        status: sourceRecipe.status, lines: sourceRecipe.lines
      }],
      expectedRecipes: [{
        id: sourceRecipe.id, recipeId: sourceRecipe.recipeId,
        version: sourceRecipe.version, status: sourceRecipe.status
      }],
      recipeRevisions: [proposedRecipe],
      event
    })).rejects.toThrow("Ingredient change conflict");

    expect(await ingredients.getByRevisionId(next.id)).toBeUndefined();
    expect(await recipes.getByRevisionId(proposedRecipe.id)).toBeUndefined();
    expect(await new AuditRepository(db).listByRevisionId(next.id)).toHaveLength(0);
  });

  it("creates a recipe successor and audit event atomically with source preconditions", async () => {
    const repository = new RecipeRepository(db);
    const source = recipeRevision(crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID());
    await repository.save(source);
    const successor: RecipeRevision = {
      ...source, id: crypto.randomUUID(), version: 2, status: "DRAFT",
      calculatedAssertions: [], createdAt: actor.reviewedAt
    };
    const event = {
      id: crypto.randomUUID(), type: "RECIPE_RECALCULATED" as const,
      revisionId: successor.id, reviewerId: actor.reviewerId, occurredAt: actor.reviewedAt
    };

    await repository.createSuccessorWithAudit(successor, event, {
      sourceRevisionId: source.id, expectedVersion: source.version, expectedStatus: "DRAFT"
    });

    expect(await repository.getByRevisionId(successor.id)).toEqual(successor);
    expect((await new AuditRepository(db).listByRevisionId(successor.id))[0]?.type).toBe("RECIPE_RECALCULATED");
  });

  it("persists a manually revised recipe successor and its audit event atomically", async () => {
    const repository = new RecipeRepository(db);
    const source = recipeRevision(crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID());
    await repository.save(source);
    const successor: RecipeRevision = {
      ...source, id: crypto.randomUUID(), version: 2, name: "Revised test bread",
      lines: [{ kind: "INGREDIENT", ingredientRevisionId: crypto.randomUUID(), quantity: 1.5, unit: "kg" }],
      status: "DRAFT", calculatedAssertions: [], createdAt: actor.reviewedAt
    };
    const event = {
      id: crypto.randomUUID(), type: "RECIPE_REVISED" as const,
      revisionId: successor.id, reviewerId: actor.reviewerId, occurredAt: actor.reviewedAt
    };

    await repository.createSuccessorWithAudit(successor, event, {
      sourceRevisionId: source.id, expectedVersion: source.version, expectedStatus: source.status
    });

    expect(await repository.getByRevisionId(successor.id)).toEqual(successor);
    expect((await new AuditRepository(db).listByRevisionId(successor.id))[0]?.type).toBe("RECIPE_REVISED");
    expect(await repository.getByRevisionId(source.id)).toEqual(source);
  });

  it("rejects a recipe successor when its source changed before the transaction", async () => {
    const repository = new RecipeRepository(db);
    const source = recipeRevision(crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID());
    const later = { ...source, id: crypto.randomUUID(), version: 3 };
    await repository.save(source);
    await repository.save(later);
    const successor: RecipeRevision = {
      ...source, id: crypto.randomUUID(), version: 2, status: "DRAFT",
      calculatedAssertions: [], createdAt: actor.reviewedAt
    };
    const event = {
      id: crypto.randomUUID(), type: "RECIPE_RECALCULATED" as const,
      revisionId: successor.id, reviewerId: actor.reviewerId, occurredAt: actor.reviewedAt
    };

    await expect(repository.createSuccessorWithAudit(successor, event, {
      sourceRevisionId: source.id, expectedVersion: source.version, expectedStatus: "DRAFT"
    })).rejects.toThrow("Recipe calculation conflict");

    expect(await repository.getByRevisionId(successor.id)).toBeUndefined();
    expect(await new AuditRepository(db).listByRevisionId(successor.id)).toHaveLength(0);
  });

  it("rejects a review transition when the recipe is no longer the latest revision", async () => {
    const repository = new RecipeRepository(db);
    const source = recipeRevision(crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID());
    const later = { ...source, id: crypto.randomUUID(), version: 3 };
    await repository.save(source);
    await repository.save(later);
    const reviewed: RecipeRevision = { ...source, status: "REVIEW_REQUIRED" };
    const event = {
      id: crypto.randomUUID(), type: "RECIPE_SUBMITTED" as const,
      revisionId: source.id, reviewerId: actor.reviewerId, occurredAt: actor.reviewedAt
    };

    await expect(repository.persistReview({ revision: reviewed, event }, "DRAFT", source.version))
      .rejects.toThrow("Review conflict: this is no longer the latest revision of its record. Reload before retrying.");

    expect((await repository.getByRevisionId(source.id))?.status).toBe("DRAFT");
    expect(await new AuditRepository(db).listByRevisionId(source.id)).toHaveLength(0);
  });

  it("rejects an ingredient revision when a newer aggregate revision already exists", async () => {
    const ingredients = new IngredientRepository(db);
    const previous = ingredientRevision(crypto.randomUUID(), crypto.randomUUID());
    const later = { ...previous, id: crypto.randomUUID(), version: 3 };
    await ingredients.save(previous);
    await ingredients.save(later);
    const next = { ...previous, id: crypto.randomUUID(), version: 2, createdAt: actor.reviewedAt };
    const event = {
      id: crypto.randomUUID(), type: "INGREDIENT_CHANGE_IMPACT_APPLIED" as const,
      revisionId: next.id, reviewerId: actor.reviewerId, occurredAt: actor.reviewedAt
    };

    await expect(ingredients.persistChangeImpact({
      previousRevisionId: previous.id, expectedVersion: previous.version, expectedStatus: previous.status,
      nextIngredient: next, expectedRecipeGraph: [], expectedRecipes: [], recipeRevisions: [], event
    })).rejects.toThrow("Ingredient change conflict");

    expect(await ingredients.getByRevisionId(next.id)).toBeUndefined();
    expect(await new AuditRepository(db).listByRevisionId(next.id)).toHaveLength(0);
  });

  it("does not overwrite an existing immutable revision", async () => {
    const repository = new IngredientRepository(db);
    const initial = ingredientRevision(crypto.randomUUID(), crypto.randomUUID());
    await repository.save(initial);
    await expect(repository.save({ ...initial, name: "Silently replaced" })).rejects.toBeTruthy();
    expect((await repository.getByRevisionId(initial.id))?.name).toBe(initial.name);
  });
});
