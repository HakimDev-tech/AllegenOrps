import { Component, type ErrorInfo, type ReactNode } from "react";

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  failed: boolean;
}

/** Prevents an unexpected render/lifecycle exception from leaving a blank workspace. */
export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Local console diagnostics only; no error telemetry or record contents are transmitted.
    console.error("AllergenOps interface error.", error, info.componentStack);
  }

  render() {
    if (this.state.failed) {
      return (
        <main role="alert" style={{ maxWidth: 680, margin: "12vh auto", padding: 24, fontFamily: "system-ui", color: "#26332a" }}>
          <p style={{ fontSize: 12, letterSpacing: 1.2 }}>ALLERGENOPS · LOCAL WORKSPACE</p>
          <h1>The workspace interface stopped unexpectedly</h1>
          <p>The interface could not complete rendering. A previously committed database transaction may still be present, but the interrupted action must be checked before it is repeated.</p>
          <p>Reload the workspace, then inspect the affected record and its revision history before continuing.</p>
          <button type="button" onClick={() => window.location.reload()} style={{ padding: "10px 14px", border: "1px solid #64748b", background: "#fff", cursor: "pointer" }}>Reload workspace</button>
          <p>This tool does not certify food safety.</p>
        </main>
      );
    }
    return this.props.children;
  }
}
