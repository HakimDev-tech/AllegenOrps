import { z } from "zod";
import { ALLERGEN_IDS, isAllergenId } from "../allergens/catalog";

const dateTime = z.iso.datetime({ offset: true });
const dateOnly = z.iso.date();

export const crossContactRevisionSchema = z.object({
  id: z.uuid(),
  recordId: z.uuid(),
  version: z.number().int().positive(),
  title: z.string().trim().min(3).max(160),
  scope: z.enum(["WORKSPACE", "RECIPE"]),
  recipeId: z.uuid().optional(),
  stage: z.enum(["RECEIVING", "STORAGE", "PREPARATION", "BAKING", "DISPLAY", "SERVICE", "CLEANING", "TRANSPORT"]),
  source: z.enum(["SHARED_EQUIPMENT", "UTENSILS", "SURFACES", "STORAGE", "HANDLING", "AIRBORNE_DUST", "OTHER"]),
  location: z.string().trim().max(160).optional(),
  allergenScope: z.enum(["SPECIFIC", "ALL_ALLERGENS", "UNKNOWN"]),
  allergenIds: z.array(z.string().refine(isAllergenId)).max(14),
  scenario: z.string().trim().min(10).max(2000),
  controlMeasures: z.string().trim().max(2000).optional(),
  responsiblePerson: z.string().trim().max(120).optional(),
  reviewDueAt: dateOnly.optional(),
  evidenceReference: z.string().trim().max(500).optional(),
  status: z.enum(["DRAFT", "ACTIVE", "REVIEW_REQUIRED", "RETIRED"]),
  reviewedAt: dateTime.optional(),
  reviewerId: z.string().trim().min(1).max(120).optional(),
  createdAt: dateTime
}).strict().superRefine((record, ctx) => {
  if (record.id === record.recordId) {
    ctx.addIssue({ code: "custom", message: "Revision ID must differ from the stable cross-contact record ID.", path: ["id"] });
  }
  if (record.scope === "RECIPE" && !record.recipeId) {
    ctx.addIssue({ code: "custom", message: "Recipe-scoped cross-contact records require a recipe ID.", path: ["recipeId"] });
  }
  if (record.scope === "WORKSPACE" && record.recipeId !== undefined) {
    ctx.addIssue({ code: "custom", message: "Workspace-scoped records must not reference a recipe.", path: ["recipeId"] });
  }
  if (new Set(record.allergenIds).size !== record.allergenIds.length) {
    ctx.addIssue({ code: "custom", message: "Duplicate affected allergen identifiers.", path: ["allergenIds"] });
  }
  if (record.allergenScope === "SPECIFIC" && record.allergenIds.length === 0) {
    ctx.addIssue({ code: "custom", message: "Select at least one allergen or choose an explicit broader scope.", path: ["allergenIds"] });
  }
  if (record.allergenScope !== "SPECIFIC" && record.allergenIds.length !== 0) {
    ctx.addIssue({ code: "custom", message: "Allergen IDs must be empty unless the scope is SPECIFIC.", path: ["allergenIds"] });
  }
  if (record.status === "ACTIVE") {
    if (!record.controlMeasures?.trim()) ctx.addIssue({ code: "custom", message: "Active records require declared control measures.", path: ["controlMeasures"] });
    if (!record.responsiblePerson?.trim()) ctx.addIssue({ code: "custom", message: "Active records require a responsible person.", path: ["responsiblePerson"] });
    if (!record.reviewDueAt) ctx.addIssue({ code: "custom", message: "Active records require a review due date.", path: ["reviewDueAt"] });
    if (!record.reviewedAt || !record.reviewerId) ctx.addIssue({ code: "custom", message: "Active records require reviewer attribution and a review timestamp.", path: ["reviewedAt"] });
  }
  if (record.status !== "ACTIVE" && (record.reviewedAt !== undefined || record.reviewerId !== undefined)) {
    ctx.addIssue({ code: "custom", message: "Only ACTIVE records may carry completed review attribution.", path: ["reviewedAt"] });
  }
  if (record.status === "ACTIVE" && record.reviewedAt && record.reviewDueAt &&
      record.reviewDueAt < record.reviewedAt.slice(0, 10)) {
    ctx.addIssue({ code: "custom", message: "The next review date cannot precede the recorded review date.", path: ["reviewDueAt"] });
  }
  if ((record.reviewedAt === undefined) !== (record.reviewerId === undefined)) {
    ctx.addIssue({ code: "custom", message: "Review timestamp and reviewer must be supplied together.", path: ["reviewedAt"] });
  }
  if (record.allergenScope === "SPECIFIC" && !ALLERGEN_IDS.some(id => record.allergenIds.includes(id))) {
    ctx.addIssue({ code: "custom", message: "At least one supported allergen is required.", path: ["allergenIds"] });
  }
});
