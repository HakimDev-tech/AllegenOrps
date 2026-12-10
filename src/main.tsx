import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { AppErrorBoundary } from "./presentation/system/AppErrorBoundary";
import { openAllergenOpsDatabase } from "./infrastructure/persistence";\nimport { OperatorAccess } from "./presentation/security/OperatorAccess";


function PersistenceUnavailable() {
  return <main style={{ maxWidth: 680, margin: "12vh auto", padding: 24, fontFamily: "system-ui", color: "#26332a" }}>
    <p style={{ fontSize: 12, letterSpacing: 1.2 }}>ALLERGENOPS · LOCAL WORKSPACE</p>
    <h1>Local database unavailable</h1>
    <p>The workspace could not open its local database. No operational data has been loaded.</p>
    <p role="alert">Check browser storage permissions or close other AllergenOps tabs if a database upgrade is blocked, then retry.</p>
    <button type="button" onClick={() => window.location.reload()} style={{ padding: "10px 14px", border: "1px solid #64748b", background: "#fff", cursor: "pointer" }}>Retry application startup</button>
    <p style={{ color: "#8a3d24" }}>This tool does not certify food safety.</p>
  </main>;
}

function registerOfflineAppShell(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  void navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(error => {
    console.error("AllergenOps offline app-shell registration failed.", error);
  });
}

async function bootstrap(): Promise<void> {
  const rootElement = document.getElementById("root");
  if (!rootElement) throw new Error('Application root element "#root" was not found.');
  const root = ReactDOM.createRoot(rootElement);
  registerOfflineAppShell();
  try {
    const database = await openAllergenOpsDatabase();
    root.render(
      <React.StrictMode>
        <AppErrorBoundary>
          <OperatorAccess database={database}>
            {(workspaceDatabase, operatorDatabase) => (
              <App database={workspaceDatabase} securityDatabase={operatorDatabase} />
            )}
          </OperatorAccess>
        </AppErrorBoundary>
      </React.StrictMode>
    );
  } catch (error) {
    console.error("AllergenOps local database initialization failed.", error);
    root.render(<React.StrictMode><PersistenceUnavailable /></React.StrictMode>);
  }
}
void bootstrap();
