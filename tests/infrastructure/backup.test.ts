import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { ALLERGEN_IDS } from "../../src/domain/allergens/catalog";
import type { IngredientRevision } from "../../src/domain/ingredients/ingredient";
import type { RecipeRevision } from "../../src/domain/recipes/recipe";
import { closeDatabase, openAllergenOpsDatabase, transactionResult, STORE_NAMES } from "../../src/infrastructure/persistence/database";
import { createWorkspaceBackup, restoreWorkspaceBackup } from "../../src/infrastructure/persistence/backup";
import { IngredientRepository, RecipeRepository } from "../../src/infrastructure/persistence/repositories";

function ingredient(id: string): IngredientRevision {
  return {
    id, ingredientId: crypto.randomUUID(), version: 1, name: "Plain flour",
    composition: "Wheat flour", status: "UNVERIFIED", evidenceIds: [],
    createdAt: "2026-12-08T10:00:00.000Z",
    assertions: ALLERGEN_IDS.map(allergenId => ({ allergenId, state: "UNKNOWN" }))
  };
}

function recipe(id: string, ingredientRevisionId: string): RecipeRevision {
  return {
    id, recipeId: crypto.randomUUID(), version: 1, name: "Test loaf",
    lines: [{ kind: "INGREDIENT", ingredientRevisionId, quantity: 1, unit: "kg" }],
    status: "DRAFT", calculatedAssertions: [], calculationVersion: 1,
    createdAt: "2026-12-08T10:00:00.000Z"
  };
}

async function deleteDatabase(name: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Database deletion blocked."));
  });
}

describe("workspace backup and restore", () => {
  const opened: IDBDatabase[] = [];
  const names: string[] = [];

  async function database(): Promise<IDBDatabase> {
    const name = `allergenops-backup-${crypto.randomUUID()}`;
    names.push(name);
    const db = await openAllergenOpsDatabase(name);
    opened.push(db);
    return db;
  }

  afterEach(async () => {
    for (const db of opened.splice(0)) closeDatabase(db);
    for (const name of names.splice(0)) await deleteDatabase(name);
  });

  it("exports a versioned snapshot with ingredient and recipe history", async () => {
    const db = await database();
    const ingredientRevision = ingredient(crypto.randomUUID());
    const recipeRevision = recipe(crypto.randomUUID(), ingredientRevision.id);
    await new IngredientRepository(db).save(ingredientRevision);
    await new RecipeRepository(db).save(recipeRevision);

    const tx = db.transaction(STORE_NAMES.metadata, "readwrite");
    tx.objectStore(STORE_NAMES.metadata).put({ key: "workspaceName", value: "Test bakery" });
    await transactionResult(tx);

    const backup = await createWorkspaceBackup(db, "2026-12-08T12:00:00.000Z");
    expect(backup.format).toBe("allergenops-backup");
    expect(backup.formatVersion).toBe(1);
    expect(backup.profile.jurisdiction).toBe("England");
    expect(backup.data.ingredientRevisions).toHaveLength(1);
    expect(backup.data.recipeRevisions).toHaveLength(1);
    expect(backup.data.metadata).toContainEqual({ key: "workspaceName", value: "Test bakery" });
  });

  it("restores a validated backup atomically into another database", async () => {
    const source = await database();
    const target = await database();
    const ingredientRevision = ingredient(crypto.randomUUID());
    const recipeRevision = recipe(crypto.randomUUID(), ingredientRevision.id);
    await new IngredientRepository(source).save(ingredientRevision);
    await new RecipeRepository(source).save(recipeRevision);
    const backup = await createWorkspaceBackup(source);

    const existing = ingredient(crypto.randomUUID());
    await new IngredientRepository(target).save(existing);
    const summary = await restoreWorkspaceBackup(target, backup);

    expect(summary.ingredientRevisions).toBe(1);
    expect(summary.recipeRevisions).toBe(1);
    expect(await new IngredientRepository(target).getByRevisionId(existing.id)).toBeUndefined();
    expect(await new IngredientRepository(target).getByRevisionId(ingredientRevision.id)).toEqual(ingredientRevision);
    expect(await new RecipeRepository(target).getByRevisionId(recipeRevision.id)).toEqual(recipeRevision);
  });

  it("rejects an unsupported backup without changing existing data", async () => {
    const db = await database();
    const existing = ingredient(crypto.randomUUID());
    await new IngredientRepository(db).save(existing);

    await expect(restoreWorkspaceBackup(db, { format: "unknown", formatVersion: 99 }))
      .rejects.toThrow("Backup file is invalid or uses an unsupported format.");
    expect(await new IngredientRepository(db).getByRevisionId(existing.id)).toEqual(existing);
  });

  it("rejects broken recipe references before opening a destructive restore transaction", async () => {
    const db = await database();
    const existing = ingredient(crypto.randomUUID());
    await new IngredientRepository(db).save(existing);
    const source = await database();
    const sourceIngredient = ingredient(crypto.randomUUID());
    await new IngredientRepository(source).save(sourceIngredient);
    const broken = await createWorkspaceBackup(source);
    broken.data.recipeRevisions.push(recipe(crypto.randomUUID(), crypto.randomUUID()));

    await expect(restoreWorkspaceBackup(db, broken)).rejects.toThrow("Backup contains a broken dependency");
    expect(await new IngredientRepository(db).getByRevisionId(existing.id)).toEqual(existing);
  });

  it("rejects duplicate aggregate versions and malformed records", async () => {
    const source = await database();
    const first = ingredient(crypto.randomUUID());
    await new IngredientRepository(source).save(first);
    const backup = await createWorkspaceBackup(source);
    backup.data.ingredientRevisions.push({ ...first, id: crypto.randomUUID() });

    const target = await database();
    await expect(restoreWorkspaceBackup(target, backup)).rejects.toThrow("duplicate aggregate versions");
    expect(await new IngredientRepository(target).listAll()).toHaveLength(0);
  });

  it("rejects cyclic nested recipe dependencies in a backup", async () => {
    const db = await database();
    const firstId = crypto.randomUUID();
    const secondId = crypto.randomUUID();
    const first: RecipeRevision = {
      id: firstId, recipeId: crypto.randomUUID(), version: 1, name: "First",
      lines: [{ kind: "SUB_RECIPE", recipeRevisionId: secondId, quantity: 1, unit: "batch" }],
      status: "DRAFT", calculatedAssertions: [], calculationVersion: 1,
      createdAt: "2026-12-08T10:00:00.000Z"
    };
    const second: RecipeRevision = {
      id: secondId, recipeId: crypto.randomUUID(), version: 1, name: "Second",
      lines: [{ kind: "SUB_RECIPE", recipeRevisionId: firstId, quantity: 1, unit: "batch" }],
      status: "DRAFT", calculatedAssertions: [], calculationVersion: 1,
      createdAt: "2026-12-08T10:00:00.000Z"
    };
    const repository = new RecipeRepository(db);
    await repository.save(first);
    await repository.save(second);

    await expect(createWorkspaceBackup(db)).rejects.toThrow("cyclic recipe dependency graph");
  });

  it("does not silently merge data: restore replaces all managed stores", async () => {
    const source = await database();
    const target = await database();
    const sourceRecord = ingredient(crypto.randomUUID());
    const targetRecord = ingredient(crypto.randomUUID());
    await new IngredientRepository(source).save(sourceRecord);
    await new IngredientRepository(target).save(targetRecord);

    const backup = await createWorkspaceBackup(source);
    await restoreWorkspaceBackup(target, backup);

    expect(await new IngredientRepository(target).listAll()).toEqual([sourceRecord]);
    expect(await new IngredientRepository(target).getByRevisionId(targetRecord.id)).toBeUndefined();
  });
});
