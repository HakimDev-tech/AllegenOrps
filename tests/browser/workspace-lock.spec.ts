import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const username = "workspace.owner";
const displayName = "Workspace Owner";
const password = "correct horse battery staple 2026";

async function signIn(page: import("@playwright/test").Page) {
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in & unlock" }).click();
}

test("encrypts persistent workspace data and enforces a single writable browser tab", async ({ browser }) => {
  const context = await browser.newContext();
  const firstTab = await context.newPage();
  await firstTab.goto("/");
  await expect(firstTab.getByRole("heading", { name: "Create workspace administrator" })).toBeVisible();

  await firstTab.getByLabel("Username").fill(username);
  await firstTab.getByLabel("Display name").fill(displayName);
  await firstTab.getByLabel("Password").fill(password);
  await firstTab.getByRole("button", { name: "Create administrator & encrypt workspace" }).click();
  await expect(firstTab.locator(".masthead__title")).toHaveText("AllergenOps");

  const persistedState = await firstTab.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("allergenops");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = database.transaction(
      ["workspaceVault", "ingredientRevisions", "recipeRevisions", "auditEvents", "crossContactRevisions"],
      "readonly"
    );
    const [envelope, ingredients, recipes, audit, crossContacts] = await Promise.all([
      new Promise<unknown>((resolve, reject) => {
        const request = transaction.objectStore("workspaceVault").get("workspace");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }),
      new Promise<unknown[]>((resolve, reject) => {
        const request = transaction.objectStore("ingredientRevisions").getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }),
      new Promise<unknown[]>((resolve, reject) => {
        const request = transaction.objectStore("recipeRevisions").getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }),
      new Promise<unknown[]>((resolve, reject) => {
        const request = transaction.objectStore("auditEvents").getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }),
      new Promise<unknown[]>((resolve, reject) => {
        const request = transaction.objectStore("crossContactRevisions").getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      })
    ]);
    database.close();
    return {
      envelope,
      plaintextBusinessRecordCount: ingredients.length + recipes.length + audit.length + crossContacts.length
    };
  });

  expect(persistedState.envelope).toMatchObject({
    format: "allergenops-vault-record",
    version: 1,
    id: "workspace"
  });
  expect((persistedState.envelope as { ciphertext?: string }).ciphertext).toBeTruthy();
  expect(persistedState.plaintextBusinessRecordCount).toBe(0);

  const secondTab = await context.newPage();
  await secondTab.goto("/");
  await expect(secondTab.getByRole("heading", { name: "Operator sign-in" })).toBeVisible();
  await signIn(secondTab);
  await expect(secondTab.getByRole("alert")).toContainText("Another AllergenOps tab currently holds the workspace lock");

  await firstTab.getByRole("button", { name: "Lock session" }).click();
  await expect(firstTab.getByRole("heading", { name: "Operator sign-in" })).toBeVisible();

  await signIn(secondTab);
  await expect(secondTab.locator(".masthead__title")).toHaveText("AllergenOps");

  await secondTab.locator('aside.ledger-rail a[href="#ingredients"]').click();
  await secondTab.getByRole("button", { name: /Add ingredient/ }).click();
  await secondTab.getByLabel("Ingredient name *").fill("Crash recovery flour");
  await secondTab.getByRole("button", { name: "Create ingredient" }).click();
  await expect(secondTab.getByText("Crash recovery flour", { exact: true })).toBeVisible();

  // A hard reload must release the old document Web Lock and restore the
  // last acknowledged encrypted snapshot from persistent IndexedDB.
  await secondTab.reload();
  await expect(secondTab.getByRole("heading", { name: "Operator sign-in" })).toBeVisible();
  await signIn(firstTab);
  await expect(firstTab.locator(".masthead__title")).toHaveText("AllergenOps");
  await firstTab.locator('aside.ledger-rail a[href="#ingredients"]').click();
  await expect(firstTab.getByText("Crash recovery flour", { exact: true })).toBeVisible();
  await context.close();
});

test("exports an encrypted browser backup and restores its validated snapshot", async ({ browser }) => {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  const backupPassphrase = "portable backup phrase 2026";


  await page.goto("/");
  await page.evaluate((passphrase) => {
    window.prompt = () => passphrase;
    window.confirm = () => true;
  }, backupPassphrase);
  await expect(page.getByRole("heading", { name: "Create workspace administrator" })).toBeVisible();
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Display name").fill(displayName);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create administrator & encrypt workspace" }).click();
  await expect(page.locator(".masthead__title")).toHaveText("AllergenOps");

  async function createIngredient(name: string) {
    await page.locator('aside.ledger-rail a[href="#ingredients"]').click();
    await page.getByRole("button", { name: /Add ingredient/ }).click();
    await page.getByLabel("Ingredient name *").fill(name);
    await page.getByRole("button", { name: "Create ingredient" }).click();
    await expect(page.getByText(name, { exact: true })).toBeVisible();
  }

  await createIngredient("Oat flour");
  await page.locator('aside.ledger-rail a[href="#data"]').click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download backup" }).click()
  ]);
  const downloadPath = await download.path();
  if (!downloadPath) throw new Error("The encrypted backup download did not produce a readable file.");
  const backupJson = await readFile(downloadPath, "utf8");
  const encryptedBackup = JSON.parse(backupJson) as { format?: string; ciphertext?: string };
  expect(encryptedBackup.format).toBe("allergenops-encrypted-backup");
  expect(encryptedBackup.ciphertext).toBeTruthy();
  expect(backupJson).not.toContain("Oat flour");

  await createIngredient("Rice flour");
  await page.locator('aside.ledger-rail a[href="#data"]').click();
  await page.locator('input[type="file"]').setInputFiles({
    name: "allergenops-encrypted-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(backupJson)
  });
  await expect(page.getByText(/Restore complete: 1 ingredient revisions/)).toBeVisible();

  await page.locator('aside.ledger-rail a[href="#ingredients"]').click();
  await expect(page.getByText("Oat flour", { exact: true })).toBeVisible();
  await expect(page.getByText("Rice flour", { exact: true })).toHaveCount(0);

  const persistedState = await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("allergenops");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = database.transaction(["workspaceVault", "ingredientRevisions"], "readonly");
    const [envelope, plaintextRecords] = await Promise.all([
      new Promise<unknown>((resolve, reject) => {
        const request = transaction.objectStore("workspaceVault").get("workspace");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }),
      new Promise<unknown[]>((resolve, reject) => {
        const request = transaction.objectStore("ingredientRevisions").getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      })
    ]);
    database.close();
    return { envelope, plaintextRecordCount: plaintextRecords.length };
  });
  expect(persistedState.envelope).toMatchObject({ format: "allergenops-vault-record", id: "workspace" });
  expect(persistedState.plaintextRecordCount).toBe(0);
  await context.close();
});


test("renders untrusted record text as text and exposes storage health without HTML injection", async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  const payload = '<img src=x onerror="window.__allergenopsXss=true">';
  await page.goto("/");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Display name").fill(displayName);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create administrator & encrypt workspace" }).click();
  await expect(page.locator(".masthead__title")).toHaveText("AllergenOps");

  await page.locator('aside.ledger-rail a[href="#ingredients"]').click();
  await page.getByRole("button", { name: /Add ingredient/ }).click();
  await page.getByLabel("Ingredient name *").fill(payload);
  await page.getByRole("button", { name: "Create ingredient" }).click();
  await expect(page.getByText(payload, { exact: true })).toBeVisible();
  await expect(page.locator('img[src="x"]')).toHaveCount(0);
  expect(await page.evaluate(() => (window as Window & { __allergenopsXss?: boolean }).__allergenopsXss)).toBeUndefined();

  await page.locator('aside.ledger-rail a[href="#data"]').click();
  await expect(page.getByRole("heading", { name: "Storage health" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Request persistent storage" })).toBeVisible();
  await context.close();
});

test("opens the printable recipe matrix in a detached popup with escaped record content", async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  const recipeName = "Popup isolation recipe <script>window.__popupXss=true</script>";
  const ingredientName = "Popup test ingredient";

  await page.goto("/");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Display name").fill(displayName);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create administrator & encrypt workspace" }).click();
  await expect(page.locator(".masthead__title")).toHaveText("AllergenOps");

  await page.locator('aside.ledger-rail a[href="#ingredients"]').click();
  await page.getByRole("button", { name: /Add ingredient/ }).click();
  await page.getByLabel("Ingredient name *").fill(ingredientName);
  await page.getByRole("button", { name: "Create ingredient" }).click();
  await expect(page.getByText(ingredientName, { exact: true })).toBeVisible();

  await page.locator('aside.ledger-rail a[href="#recipes"]').click();
  await page.getByRole("button", { name: /Add recipe|Create recipe/ }).click();
  await page.getByLabel("Recipe name *").fill(recipeName);
  await page.getByLabel("Ingredient revision *").selectOption({ label: `${ingredientName} · v1 · UNVERIFIED` });
  await page.getByRole("button", { name: "Create draft recipe" }).click();
  await expect(page.getByText(recipeName, { exact: true })).toBeVisible();

  await page.locator('aside.ledger-rail a[href="#exports"]').click();
  await expect(page.getByRole("heading", { name: "Exports & print" })).toBeVisible();

  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    page.getByRole("button", { name: "Open printable matrix" }).click()
  ]);
  await popup.waitForLoadState("domcontentloaded");

  expect(await popup.evaluate(() => window.opener)).toBeNull();
  await expect(popup).toHaveTitle(new RegExp("Popup isolation recipe"));
  await expect(popup.getByRole("heading", { name: /Popup isolation recipe/ })).toBeVisible();
  await expect(popup.getByText("No source revision recorded", { exact: true }).first()).toBeVisible();
  await expect(popup.getByText("INCOMPLETE", { exact: true })).toBeVisible();
  expect(await popup.evaluate(() => (window as Window & { __popupXss?: boolean }).__popupXss)).toBeUndefined();

  await context.close();
});
