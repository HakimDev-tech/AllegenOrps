import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { openAllergenOpsDatabase } from "./infrastructure/persistence";

function PersistenceUnavailable() {
  return <main style={{ maxWidth: 680, margin: "12vh auto", padding: 24, fontFamily: "system-ui", color: "#26332a" }}>
    <p style={{ fontSize: 12, letterSpacing: 1.2 }}>ALLERGENOPS · LOCAL WORKSPACE</p>
    <h1>Local database unavailable</h1>
    <p>The workspace could not open its local database. No operational data has been loaded.</p>
    <p role="alert">Check browser storage permissions and reload the application.</p>
    <p style={{ color: "#8a3d24" }}>This tool does not certify food safety.</p>
  </main>;
}

function registerOfflineAppShell(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(error => {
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
    root.render(<React.StrictMode><App database={database} /></React.StrictMode>);
  } catch (error) {
    console.error("AllergenOps local database initialization failed.", error);
    root.render(<React.StrictMode><PersistenceUnavailable /></React.StrictMode>);
  }
}
void bootstrap();
