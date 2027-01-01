import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ login: vi.fn() }),
}));
vi.mock("@/lib/api-auth", () => ({
  apiAuthService: {
    onesaEntry: vi.fn().mockResolvedValue({ enabled: true, signup: true }),
    startOnesa: vi.fn(),
  },
}));
import Login from "@/pages/Login";

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

describe("sign-in result notices", () => {
  it.each([
    [
      "verify",
      "Confirm your email address first. Open the link in our email, then sign in again.",
    ],
    [
      "denied",
      "Onesa did not open Logistics for this account. If you have just signed up, confirm your email address first. Otherwise, try again in a few minutes or ask your administrator. Administrators must complete MFA.",
    ],
    ["cancelled", "Sign-in was cancelled. You can try again."],
    ["restart", "This sign-in has expired. Please start again."],
  ])("explains %s", async (reason, text) => {
    window.history.replaceState(null, "", "/#/login?mode=live&onesa=" + reason);
    render(<Login />);
    expect((await screen.findByRole("alert")).textContent).toBe(text);
  });
});
