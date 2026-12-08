import { describe, expect, it } from "vitest";
import { crossContactRevisionSchema } from "../../src/domain/cross-contact/cross-contact.schema";

const base = {
  id: "11111111-1111-4111-8111-111111111111",
  recordId: "22222222-2222-4222-8222-222222222222",
  version: 1,
  title: "Shared mixer between dough batches",
  scope: "WORKSPACE" as const,
  stage: "PREPARATION" as const,
  source: "SHARED_EQUIPMENT" as const,
  allergenScope: "UNKNOWN" as const,
  allergenIds: [],
  scenario: "The mixer is used for multiple dough types during the same shift.",
  status: "DRAFT" as const,
  createdAt: "2026-12-08T10:00:00.000Z"
};

describe("cross-contact revision schema", () => {
  it("accepts a draft with an explicitly unknown allergen scope", () => {
    expect(crossContactRevisionSchema.safeParse(base).success).toBe(true);
  });

  it("requires a recipe reference for recipe-scoped records", () => {
    const result = crossContactRevisionSchema.safeParse({ ...base, scope: "RECIPE" });
    expect(result.success).toBe(false);
  });

  it("rejects a recipe reference on a workspace-wide record", () => {
    const result = crossContactRevisionSchema.safeParse({ ...base, recipeId: "33333333-3333-4333-8333-333333333333" });
    expect(result.success).toBe(false);
  });

  it("requires explicit allergen IDs for a specific allergen scope", () => {
    const result = crossContactRevisionSchema.safeParse({ ...base, allergenScope: "SPECIFIC" });
    expect(result.success).toBe(false);
  });

  it("requires controls, owner, review date and reviewer attribution before activation", () => {
    const result = crossContactRevisionSchema.safeParse({ ...base, status: "ACTIVE" });
    expect(result.success).toBe(false);
  });

  it("rejects a next-review date earlier than the recorded review date", () => {
    const result = crossContactRevisionSchema.safeParse({
      ...base,
      status: "ACTIVE",
      controlMeasures: "Clean and inspect the mixer under the documented procedure.",
      responsiblePerson: "Shift supervisor",
      reviewDueAt: "2026-12-07",
      reviewedAt: "2026-12-08T10:30:00.000Z",
      reviewerId: "local-operator"
    });
    expect(result.success).toBe(false);
  });

  it("accepts an active record only when its human review fields are complete", () => {
    const result = crossContactRevisionSchema.safeParse({
      ...base,
      status: "ACTIVE",
      controlMeasures: "Clean and inspect the mixer under the documented procedure.",
      responsiblePerson: "Shift supervisor",
      reviewDueAt: "2027-01-08",
      reviewedAt: "2026-12-08T10:30:00.000Z",
      reviewerId: "local-operator"
    });
    expect(result.success).toBe(true);
  });
});
