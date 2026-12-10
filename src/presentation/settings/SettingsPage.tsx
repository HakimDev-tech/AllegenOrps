import { useState } from "react";
import type { WorkspacePreferences, WorkspaceStartPage } from "./workspace-preferences";

interface SettingsPageProps {
  preferences: WorkspacePreferences;
  onChange: (preferences: WorkspacePreferences) => boolean;
}

const START_PAGE_OPTIONS: { value: WorkspaceStartPage; label: string; description: string }[] = [
  { value: "overview", label: "Overview", description: "Operational snapshot and pending work." },
  { value: "ingredients", label: "Ingredients", description: "Ingredient evidence and revision register." },
  { value: "recipes", label: "Recipes", description: "Formulations, calculation snapshots and approvals." },
  { value: "reviews", label: "Review queue", description: "Items awaiting human verification or approval." },
  { value: "cross-contact", label: "Cross-contact", description: "Operational route and process records." },
  { value: "exports", label: "Exports", description: "Controlled document and CSV exports." },
  { value: "data", label: "Data & backup", description: "Workspace backup and restore operations." }
];

export function SettingsPage({ preferences, onChange }: SettingsPageProps) {
  const [saveState, setSaveState] = useState<"saved" | "session" | null>(null);

  function update(next: WorkspacePreferences) {
    const saved = onChange(next);
    setSaveState(saved ? "saved" : "session");
  }

  return (
    <div className="workspace-settings">
      <header className="workspace-settings__heading">
        <div>
          <div className="eyebrow">WORKSPACE / CONFIGURATION</div>
          <h1>Settings</h1>
          <p>Configure how this local workspace is presented when you work with operational records.</p>
        </div>
        <div className="workspace-settings__scope"><span>LOCAL</span> Preferences · this browser</div>
      </header>

      {saveState && <div className={saveState === "saved" ? "notice notice--success" : "notice notice--warning"} role="status">
        {saveState === "saved"
          ? "Preferences saved in this browser profile."
          : "Browser storage is unavailable. Changes apply for this session only."}
      </div>}

      <section className="workspace-settings__section" aria-labelledby="interface-title">
        <div className="workspace-settings__section-heading">
          <div><span className="workspace-settings__index">01</span><div><div className="eyebrow">PRESENTATION</div><h2 id="interface-title">Interface preferences</h2></div></div>
          <p>These settings affect the interface only. They do not change stored records or calculation results.</p>
        </div>
        <div className="workspace-settings__setting">
          <div><label htmlFor="interface-density">Information density</label><p>Choose the vertical spacing used by record tables and operational lists.</p></div>
          <div className="workspace-settings__control"><select id="interface-density" value={preferences.density} onChange={event => update({ ...preferences, density: event.target.value as WorkspacePreferences["density"] })}><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select><small>{preferences.density === "compact" ? "More rows visible at once." : "More breathing room between records."}</small></div>
        </div>
        <div className="workspace-settings__setting">
          <div><label htmlFor="workspace-start-page">Default opening page</label><p>Used when the application opens without a page selected in its URL.</p></div>
          <div className="workspace-settings__control"><select id="workspace-start-page" value={preferences.startPage} onChange={event => update({ ...preferences, startPage: event.target.value as WorkspaceStartPage })}>{START_PAGE_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select><small>{START_PAGE_OPTIONS.find(option => option.value === preferences.startPage)?.description}</small></div>
        </div>
      </section>

      <section className="workspace-settings__section" aria-labelledby="workspace-profile-title">
        <div className="workspace-settings__section-heading">
          <div><span className="workspace-settings__index">02</span><div><div className="eyebrow">OPERATING PROFILE</div><h2 id="workspace-profile-title">Workspace profile</h2></div></div>
          <p>Product and jurisdiction are fixed. The operator attribution label above is editable and is not a security identity.</p>
        </div>
        <div className="workspace-settings__setting">
          <div><label htmlFor="operator-label">Operator attribution label</label><p>Used in new review and lifecycle audit events. This is a self-declared local label, not an authenticated identity.</p></div>
          <div className="workspace-settings__control"><input id="operator-label" type="text" required maxLength={80} value={preferences.operatorLabel} onChange={event => update({ ...preferences, operatorLabel: event.target.value.slice(0, 80) })} onBlur={() => { if (!preferences.operatorLabel.trim()) update({ ...preferences, operatorLabel: "Local operator" }); }} /><small>Changing it does not rewrite historical events.</small></div>
        </div>
        <dl className="workspace-settings__profile">
          <div><dt>Product</dt><dd>AllergenOps</dd></div>
          <div><dt>Regulatory profile</dt><dd>England · 14 allergen categories</dd></div>
          <div><dt>Storage engine</dt><dd>IndexedDB · local browser profile</dd></div>
          <div><dt>Connectivity</dt><dd>Offline-first · no cloud synchronization</dd></div>
          <div><dt>Workspace identity</dt><dd>Single local operator · no account system</dd></div>
          <div><dt>Calculation authority</dt><dd>Decision support only · human review required</dd></div>
        </dl>
      </section>

      <section className="workspace-settings__section workspace-settings__limits" aria-labelledby="limits-title">
        <div className="workspace-settings__section-heading">
          <div><span className="workspace-settings__index">03</span><div><div className="eyebrow">DATA BOUNDARIES</div><h2 id="limits-title">What settings cannot do</h2></div></div>
        </div>
        <ul>
          <li>Preferences are stored in this browser profile and are not included in workspace JSON backups.</li>
          <li>Clearing browser site data may remove these preferences and the local operational database.</li>
          <li>The operator label is self-declared and editable. It does not authenticate a person, enforce roles or prevent another person using this browser from acting under the same label.</li>
          <li>There are no user accounts, roles, cloud sync, remote administration or multi-device preference synchronization.</li>
          <li>Changing interface density or the opening page does not alter evidence, allergen assertions, approvals or audit events.</li>
        </ul>
      </section>
    </div>
  );
}
