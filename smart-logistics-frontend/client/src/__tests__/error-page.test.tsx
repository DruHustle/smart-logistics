import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import ErrorBoundary from "@/components/ErrorBoundary";
import { eventLabel } from "@/lib/workspace";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const Broken = (): never => {
  throw new Error("synthetic rendering failure");
};

describe("error page", () => {
  it("says that the page failed and offers working ways out", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "Something went wrong"
    );
    expect(screen.getByRole("button", { name: "Reload page" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Go to overview" })).toBeTruthy();
    // A failure is never presented as a planned feature, and stays private.
    expect(document.body.textContent).not.toMatch(/coming soon|development/i);
    expect(document.body.textContent).not.toContain("synthetic");
  });
});

describe("carrier event names", () => {
  it("uses words for known events and keeps an unknown name as received", () => {
    expect(eventLabel("shipment.location")).toBe("Location reported");
    expect(eventLabel("in_transit")).toBe("In transit");
    expect(eventLabel("customs.hold")).toBe("customs.hold");
  });
});
