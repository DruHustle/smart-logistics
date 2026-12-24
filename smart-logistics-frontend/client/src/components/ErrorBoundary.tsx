import { Component, ErrorInfo, ReactNode } from "react";
import { OnesaLockup } from "@/components/OnesaLockup";
import { Button } from "@/components/ui/button";

/**
 * Last resort for a rendering error. It sits outside the router and the theme
 * providers, so it only uses the browser's own address and reload.
 */
export default class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Error caught by boundary:", error);
    console.error("Error info:", info);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="crash-page">
        <OnesaLockup size={28} />
        <div role="alert">
          <h1>Something went wrong</h1>
          <p>
            This page could not be shown. Reload it, or go back to the overview.
          </p>
        </div>
        <div className="actions">
          <Button onClick={() => window.location.reload()}>Reload page</Button>
          <Button
            variant="outline"
            onClick={() => {
              window.location.hash = "#/";
              window.location.reload();
            }}
          >
            Go to overview
          </Button>
        </div>
      </main>
    );
  }
}
