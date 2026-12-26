import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { workspaceFetch } from "./api-origin";
import { apiAuthService } from "./api-auth";
import { requestJSON } from "./requests";
import { readSource } from "@/contexts/DataContext";
import {
  isOpenDemo,
  openSharedDemoAddress,
  requestSignIn,
  takeSignInRequest,
} from "./open-demo";

const fetch = vi.fn();
beforeEach(() => {
  fetch.mockReset().mockImplementation(async () => Response.json({ ok: true }));
  vi.stubGlobal("fetch", fetch);
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

describe("open demo", () => {
  it("is chosen by its address alone", () => {
    for (const path of ["/demo", "/demo/", "/demo/supply-chain/orders"])
      expect(isOpenDemo(path), path).toBe(true);
    for (const path of ["/", "/demos", "/supply-chain/demo", "/login", ""])
      expect(isOpenDemo(path), path).toBe(false);
  });

  it("refuses every way a page could reach the workspace API", async () => {
    window.history.replaceState(null, "", "/#/demo/supply-chain/shipments?q=1");
    const refused = "The demo works with sample data only";
    await expect(workspaceFetch("/api/operations/orders")).rejects.toThrow(
      refused
    );
    await expect(
      requestJSON("/api/operations/shipments", "POST", {})
    ).rejects.toThrow(refused);
    await expect(
      readSource("/api/operations/shipments", new AbortController().signal)
    ).rejects.toThrow(refused);
    await expect(apiAuthService.startOnesa()).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("leaves real requests alone outside the demo", async () => {
    window.history.replaceState(null, "", "/#/supply-chain/shipments");
    await workspaceFetch("/api/operations/orders");
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("opens the short shared address, but no other page", () => {
    window.history.replaceState(null, "", "/demo");
    openSharedDemoAddress();
    expect(window.location.pathname + window.location.hash).toBe("/#/demo");
    window.history.replaceState(null, "", "/demo#/login");
    openSharedDemoAddress();
    expect(window.location.hash).toBe("#/login");
  });

  it("asks for sign-in once", () => {
    expect(takeSignInRequest()).toBe(false);
    requestSignIn();
    expect(takeSignInRequest()).toBe(true);
    expect(takeSignInRequest()).toBe(false);
  });
});
