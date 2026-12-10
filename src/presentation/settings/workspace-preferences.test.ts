import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_WORKSPACE_PREFERENCES,
  readWorkspacePreferences,
  saveWorkspacePreferences
} from "./workspace-preferences";

describe("workspace preferences", () => {
  let values: Map<string, string>;
  let storage: { getItem: ReturnType<typeof vi.fn>; setItem: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    values = new Map();
    storage = {
      getItem: vi.fn((key: string) => values.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => { values.set(key, value); })
    };
    vi.stubGlobal("window", { localStorage: storage });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns safe defaults when no preference record exists", () => {
    expect(readWorkspacePreferences()).toEqual(DEFAULT_WORKSPACE_PREFERENCES);
  });

  it("persists and reads supported preferences", () => {
    const preferences = { density: "compact" as const, startPage: "reviews" as const, operatorLabel: "Quality manager" };
    expect(saveWorkspacePreferences(preferences)).toBe(true);
    expect(readWorkspacePreferences()).toEqual(preferences);
  });

  it("falls back safely when stored JSON is malformed", () => {
    values.set("allergenops.workspace-preferences.v1", "{invalid");
    expect(readWorkspacePreferences()).toEqual(DEFAULT_WORKSPACE_PREFERENCES);
  });

  it("normalizes unsupported values instead of trusting stored data", () => {
    values.set("allergenops.workspace-preferences.v1", JSON.stringify({
      density: "ultra",
      startPage: "billing"
    }));
    expect(readWorkspacePreferences()).toEqual(DEFAULT_WORKSPACE_PREFERENCES);
  });

  it("supplies a default operator label for preferences saved by older versions", () => {
    values.set("allergenops.workspace-preferences.v1", JSON.stringify({ density: "compact", startPage: "reviews" }));
    expect(readWorkspacePreferences()).toEqual({ density: "compact", startPage: "reviews", operatorLabel: "Local operator" });
  });

  it("trims the saved operator label when reading", () => {
    values.set("allergenops.workspace-preferences.v1", JSON.stringify({ density: "comfortable", startPage: "overview", operatorLabel: "  Quality manager  " }));
    expect(readWorkspacePreferences().operatorLabel).toBe("Quality manager");
  });

  it("reports storage write failures without throwing", () => {
    storage.setItem.mockImplementation(() => { throw new Error("quota exceeded"); });
    expect(saveWorkspacePreferences({ density: "compact", startPage: "data", operatorLabel: "Local operator" })).toBe(false);
  });
});
