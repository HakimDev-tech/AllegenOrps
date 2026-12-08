import { describe, expect, it } from "vitest";
import { ALLERGEN_IDS } from "../../src/domain/allergens/catalog";
import { ingredientRevisionSchema } from "../../src/domain/ingredients/ingredient.schema";

const timestamp = "2026-12-08T12:00:00.000Z";
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("ingredient revision schema", () => {
  it("accepts an evidence-backed ABSENT_VERIFIED assertion before a reviewer stamps verification", () => {
    const result = ingredientRevisionSchema.safeParse({
      id: uuid(1),
      ingredientId: uuid(2),
      version: 1,
      name: "Oat flour",
      composition: "Oats",
      assertions: ALLERGEN_IDS.map((allergenId, index) => ({
        allergenId,
        state: index === 0 ? "ABSENT_VERIFIED" : "UNKNOWN",
        ...(index === 0 ? { sourceId: "supplier-spec", evidenceScope: "full ingredient declaration" } : {})
      })),
      status: "UNVERIFIED",
      evidenceIds: [],
      createdAt: timestamp
    });
    expect(result.success).toBe(true);
  });
});
