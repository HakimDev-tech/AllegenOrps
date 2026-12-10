export type WorkspaceStartPage =
  | "overview"
  | "ingredients"
  | "recipes"
  | "reviews"
  | "cross-contact"
  | "exports"
  | "data";

export type InterfaceDensity = "comfortable" | "compact";

export interface WorkspacePreferences {
  density: InterfaceDensity;
  startPage: WorkspaceStartPage;
  operatorLabel: string;
}

export const DEFAULT_WORKSPACE_PREFERENCES: WorkspacePreferences = {
  density: "comfortable",
  startPage: "overview",
  operatorLabel: "Local operator"
};

const STORAGE_KEY = "allergenops.workspace-preferences.v1";

const START_PAGES = new Set<WorkspaceStartPage>([
  "overview", "ingredients", "recipes", "reviews", "cross-contact", "exports", "data"
]);

export function readWorkspacePreferences(): WorkspacePreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_WORKSPACE_PREFERENCES;
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return DEFAULT_WORKSPACE_PREFERENCES;
    const candidate = value as Record<string, unknown>;
    return {
      density: candidate.density === "compact" ? "compact" : "comfortable",
      startPage: typeof candidate.startPage === "string" && START_PAGES.has(candidate.startPage as WorkspaceStartPage)
        ? candidate.startPage as WorkspaceStartPage
        : "overview",
      operatorLabel: typeof candidate.operatorLabel === "string" && candidate.operatorLabel.trim().length > 0
        ? candidate.operatorLabel.trim().slice(0, 80)
        : "Local operator"
    };
  } catch {
    return DEFAULT_WORKSPACE_PREFERENCES;
  }
}

export function saveWorkspacePreferences(preferences: WorkspacePreferences): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    return true;
  } catch {
    return false;
  }
}
