import { describe, expect, it } from "vitest";
import { normalizePersistenceError } from "../../src/infrastructure/persistence/database";

describe("persistence error normalization", () => {
  it("explains quota exhaustion without hiding the recovery path", () => {
    const error = normalizePersistenceError(
      new DOMException("Quota reached", "QuotaExceededError"),
      "Fallback"
    );
    expect(error.message).toContain("Browser storage is full");
    expect(error.message).toContain("encrypted backup");
    expect(error.message).toContain("Keep this session open");
  });

  it("explains blocked storage permissions", () => {
    const error = normalizePersistenceError(
      new DOMException("Storage denied", "SecurityError"),
      "Fallback"
    );
    expect(error.message).toContain("storage access is blocked");
  });

  it("preserves useful native transaction errors", () => {
    const original = new DOMException("Duplicate key", "ConstraintError");
    expect(normalizePersistenceError(original, "Fallback")).toBe(original);
  });
});
