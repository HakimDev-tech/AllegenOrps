import React from "react";
import ReactDOM from "react-dom/client";
import { openAllergenOpsDatabase, closeDatabase } from "./infrastructure/persistence";

type PersistenceState = "ready" | "unavailable";

function FoundationNotice({ persistenceState }: { persistenceState: PersistenceState }) {
  return (
    <main style={{ maxWidth: 760, margin: "10vh auto", padding: 24, fontFamily: "system-ui", color: "#222" }}>
      <small>ALLERGENOPS · FOUNDATION</small>
      <h1>Domain foundation initialized</h1>
      <p>The application shell remains minimal while the versioned allergen domain, validation and deterministic recipe engine are established.</p>
      <p role="status" aria-live="polite">
        Local database: {persistenceState === "ready" ? "initialized" : "unavailable"}.
      </p>
      <p style={{ color: "#8a3d24" }}>Not approved for operational production use. This tool does not certify food safety.</p>
    </main>
  );
}

async function bootstrap(): Promise<void> {
  let persistenceState: PersistenceState = "ready";

  try {
    // Opening the database runs any pending schema migrations and creates
    // the object stores before the application shell is rendered.
    const database = await openAllergenOpsDatabase();
    closeDatabase(database);
  } catch (error) {
    persistenceState = "unavailable";
    console.error("AllergenOps local database initialization failed.", error);
  }

  const rootElement = document.getElementById("root");
  if (!rootElement) {
    throw new Error('Application root element "#root" was not found.');
  }

  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <FoundationNotice persistenceState={persistenceState} />
    </React.StrictMode>
  );
}

void bootstrap();
