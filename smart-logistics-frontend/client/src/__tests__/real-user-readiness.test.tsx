import { describe, it, expect, vi, afterEach } from "vitest";
import React from "react";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import {
  canCreateShipment,
  formatAmount,
  sourceLabel,
} from "@/lib/workspace";
import { awaitingWorkspace, ReadError, readSource } from "@/contexts/DataContext";

const data = vi.hoisted(() => ({
  mode: "live" as "live" | "demo",
  setMode: vi.fn(),
  refresh: vi.fn(),
  shipments: { status: "forbidden", items: [], total: 0, code: "WORKSPACE_REQUIRED" } as {
    status: string;
    items: unknown[];
    total: number;
    code?: string;
    error?: string;
  },
}));
vi.mock("@/contexts/DataContext", async importOriginal => ({
  ...(await importOriginal<typeof import("@/contexts/DataContext")>()),
  useData: () => data,
}));
import { WorkspacePending, SourceState } from "@/components/Workspace";
import { EntryFooter } from "@/components/EntryFooter";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  data.mode = "live";
  data.setMode.mockReset();
  data.refresh.mockReset();
  data.shipments = { status: "forbidden", items: [], total: 0, code: "WORKSPACE_REQUIRED" };
});

describe("real-user readiness", () => {
  it("offers shipment creation only to the roles the API accepts", () => {
    const user = (role: "admin" | "engineer" | "analyst" | "user") => ({
      id: "1",
      email: "a@example.com",
      name: "A",
      role,
    });
    expect(canCreateShipment(user("admin"))).toBe(true);
    expect(canCreateShipment(user("engineer"))).toBe(true);
    expect(canCreateShipment(user("analyst"))).toBe(false);
    expect(canCreateShipment(user("user"))).toBe(false);
    expect(canCreateShipment(null)).toBe(false);
  });

  it("formats exact recorded amounts without dropping significant decimals", () => {
    expect(formatAmount("1240.5000")).toBe("1240.50");
    expect(formatAmount("195.1234")).toBe("195.1234");
    expect(formatAmount("12")).toBe("12.00");
    expect(formatAmount("0.0100")).toBe("0.01");
    expect(formatAmount("not-a-number")).toBe("not-a-number");
  });

  it("labels manual shipments without exposing the reserved source id", () => {
    expect(sourceLabel("workspace-operator")).toBe("Entered manually");
    expect(sourceLabel("DHL Freight")).toBe("DHL Freight");
    expect(sourceLabel(null)).toBeNull();
  });

  it("recognizes a missing workspace membership only from its explicit code", async () => {
    expect(awaitingWorkspace({ status: "forbidden", code: "WORKSPACE_REQUIRED" })).toBe(true);
    expect(awaitingWorkspace({ status: "forbidden" })).toBe(false);
    expect(awaitingWorkspace({ status: "ready", code: "WORKSPACE_REQUIRED" })).toBe(false);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ code: "WORKSPACE_REQUIRED" }), { status: 403 })
    );
    const failure = await readSource("/api/operations/shipments", new AbortController().signal).catch(e => e);
    expect(failure).toBeInstanceOf(ReadError);
    expect(failure.code).toBe("WORKSPACE_REQUIRED");
    expect(failure.message).toBe("An administrator needs to add you to a workspace.");
  });

  it("explains pending workspace access and offers sample data or a re-check", () => {
    render(<WorkspacePending />);
    expect(screen.getByRole("heading", { name: "Your workspace access is pending" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Explore sample data" }));
    expect(data.setMode).toHaveBeenCalledWith("demo");
    fireEvent.click(screen.getByRole("button", { name: /Check again/ }));
    expect(data.refresh).toHaveBeenCalled();
  });

  it("stays hidden for other permission failures and in demo mode", () => {
    data.shipments = { status: "forbidden", items: [], total: 0 };
    const { container, rerender } = render(<WorkspacePending />);
    expect(container.textContent).toBe("");
    data.shipments = { status: "forbidden", items: [], total: 0, code: "WORKSPACE_REQUIRED" };
    data.mode = "demo";
    rerender(<WorkspacePending />);
    expect(container.textContent).toBe("");
  });

  it("titles pending access and empty workspaces in plain language", () => {
    const { rerender } = render(
      <SourceState
        source={{
          status: "forbidden",
          items: [],
          total: 0,
          code: "WORKSPACE_REQUIRED",
          error: "An administrator needs to add you to a workspace.",
        }}
      />
    );
    expect(screen.getByRole("heading", { name: "Workspace access pending" })).toBeTruthy();
    rerender(<SourceState source={{ status: "forbidden", items: [], total: 0 }} />);
    expect(screen.getByRole("heading", { name: "Access denied" })).toBeTruthy();
    rerender(<SourceState source={{ status: "ready", items: [], total: 0 }} empty="No shipments yet" />);
    expect(screen.getByText("Nothing is recorded here yet. Live data never includes sample records.")).toBeTruthy();
  });

  it("replaces pending data pages with next steps, the account email and a contact route", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<WorkspacePending email="new.user@example.test" full />);
    expect(screen.getByRole("heading", { level: 1, name: "Your workspace access is pending" })).toBeTruthy();
    expect(screen.getByText("Signed in as new.user@example.test")).toBeTruthy();
    expect(screen.getByText("Ask your administrator to add you")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Copy my email" }));
    expect(writeText).toHaveBeenCalledWith("new.user@example.test");
    expect(await screen.findByRole("button", { name: "Email copied" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Contact Onesa" }).getAttribute("href")).toBe("https://onesa.eu/en/contact");
    fireEvent.click(screen.getByRole("button", { name: "Explore sample data" }));
    expect(data.setMode).toHaveBeenCalledWith("demo");
  });

  it("keeps the compact banner free of the full next-steps list", () => {
    render(<WorkspacePending email="new.user@example.test" />);
    expect(screen.getByRole("heading", { level: 2, name: "Your workspace access is pending" })).toBeTruthy();
    expect(screen.queryByText("Ask your administrator to add you")).toBeNull();
  });

  it("links help and legal pages before sign-in", () => {
    render(<EntryFooter />);
    const nav = screen.getByRole("navigation", { name: "Help and legal" });
    const links = Object.fromEntries(
      Array.from(nav.querySelectorAll("a")).map(a => [a.textContent, a.getAttribute("href")])
    );
    expect(links).toEqual({
      Help: "https://onesa.eu/en/contact",
      Privacy: "https://onesa.eu/en/privacy",
      Impressum: "https://onesa.eu/en/impressum",
      Accessibility: "https://onesa.eu/en/accessibility",
    });
  });
});
