import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiAuthService } from "./api-auth";
import { API_ORIGIN } from "./api-origin";

vi.mock("./portal-account", () => ({ hostedWorkspace: true }));

const session = API_ORIGIN + "/api/auth/session-state";
const profile = API_ORIGIN + "/api/auth/me";
const user = { id: "test-user", name: "Test", email: "test@example.invalid", role: "user" };
const response = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("hosted session bootstrap during separate API and web releases", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
  });

  it("reads the profile from the authenticated API when session-state is absent", async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(response(404, { error: "Not found" }))
      .mockResolvedValueOnce(response(200, { user }));
    vi.stubGlobal("fetch", fetch);
    expect(await new ApiAuthService().getCurrentUser()).toEqual({ success: true, user });
    expect(fetch.mock.calls.map(([url, options]) => [url, options.credentials, options.body]))
      .toEqual([[session, "include", undefined], [profile, "include", undefined]]);
  });

  it("keeps the visitor signed out when the older API rejects the cookie", async () => {
    localStorage.setItem("imsop_user", JSON.stringify(user));
    const fetch = vi.fn()
      .mockResolvedValueOnce(response(404, { error: "Not found" }))
      .mockResolvedValueOnce(response(401, { error: "Unauthorized" }));
    vi.stubGlobal("fetch", fetch);
    expect(await new ApiAuthService().getCurrentUser()).toEqual({ success: false });
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([session, profile]);
  });

  it.each([
    [200, { user: null }],
    [401, { error: "Unauthorized" }],
    [403, { error: "Forbidden" }],
    [404, { error: "User not found" }],
    [500, { error: "Not found" }],
  ] as const)("keeps the session-state decision for %i %j", async (status, body) => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(response(status, body))
      .mockResolvedValueOnce(response(200, { user }));
    vi.stubGlobal("fetch", fetch);
    expect(await new ApiAuthService().getCurrentUser()).toEqual({ success: false });
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([session]);
  });

  it("keeps pending sign-out local and makes no profile request", async () => {
    sessionStorage.setItem("imsop:signout-pending", "1");
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect((await new ApiAuthService().getCurrentUser()).success).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });
});
