import { Component, type ErrorInfo, type ReactNode } from "react";

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Unhandled UI error", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="splash" style={{ padding: 24, textAlign: "center" }}>
        <img src="/logo.jpg" alt="" width={56} height={56} style={{ borderRadius: 14 }} />
        <h1 style={{ fontSize: 20 }}>Something went wrong</h1>
        <p className="muted" style={{ maxWidth: 420 }}>
          {this.state.error.message}
        </p>
        <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
          Reload the app
        </button>
      </div>
    );
  }
}
