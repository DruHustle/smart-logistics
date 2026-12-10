import { test, expect, Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { isolate, liveSession, loginDemo } from "./helpers";

// WCAG 2.0/2.1/2.2 A and AA rules on every main screen, in light and dark,
// at the desktop and 393 px (Pixel 5) projects.
const wcag = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
async function expectAccessible(page: Page, screen: string) {
  // Let lazy charts and maps settle, and let entry animations (such as the
  // 0.18 s card reveal) finish so contrast is measured at full opacity.
  await page.waitForLoadState("networkidle");
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(a => a.playState !== "running" || a.effect?.getComputedTiming().iterations === Infinity)
  );
  const { violations } = await new AxeBuilder({ page }).withTags(wcag).analyze();
  expect(
    violations.map(v => `${screen}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target.join(" ")}`)
  ).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    `${screen} has no horizontal overflow`
  ).toBe(true);
}

const demoScreens = [
  ["overview", "/#/", "Operational overview"],
  ["shipments", "/#/supply-chain/shipments", "Shipments"],
  ["shipment detail", "/#/supply-chain/shipments/1", "SHP-"],
  ["orders", "/#/supply-chain/orders", "Orders"],
  ["analytics", "/#/insights/analytics", "Analytics"],
  ["recommendations", "/#/insights/recommendations", "Recommendations"],
  ["assistant", "/#/insights/assistant", "Assistant"],
  ["service health", "/#/infrastructure/health", "Service health"],
  ["integrations", "/#/infrastructure/integrations", "Integrations"],
  ["preferences", "/#/settings", "Preferences"],
  ["profile", "/#/profile", "Profile"],
  ["not found", "/#/no-such-page", "404"],
] as const;

for (const scheme of ["light", "dark"] as const)
  for (const [screen, path, heading] of demoScreens)
    test(`sample ${screen} meets WCAG 2.2 AA (${scheme})`, async ({ page }) => {
      test.slow();
      await isolate(page);
      await page.emulateMedia({ colorScheme: scheme });
      await loginDemo(page);
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }).first()).toContainText(heading);
      await expectAccessible(page, `${scheme} ${screen}`);
    });

test("live screens, shipment actions and account pages meet WCAG 2.2 AA", async ({ page }) => {
  test.slow();
  await liveSession(page);
  for (const path of ["/#/", "/#/supply-chain/shipments", "/#/supply-chain/shipments/77", "/#/settings", "/#/profile"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expectAccessible(page, path);
  }
});

test("a new account without a workspace sees one next-steps card, not repeated empty panels", async ({ page }) => {
  await liveSession(page, "user");
  await page.route("**/api/operations/shipments?**", route =>
    route.fulfill({ status: 403, json: { error: "Workspace required", code: "WORKSPACE_REQUIRED" } })
  );
  await page.route("**/api/operations/orders?**", route =>
    route.fulfill({ status: 403, json: { error: "Workspace required", code: "WORKSPACE_REQUIRED" } })
  );
  await page.goto("/#/");
  await expect(page.getByRole("heading", { level: 1, name: "Your workspace access is pending" })).toBeVisible();
  await expect(page.getByText("Signed in as fixture@example.test")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Workspace access pending", exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Operational overview" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Contact Onesa" })).toHaveAttribute("href", "https://onesa.eu/en/contact");
  await expectAccessible(page, "pending overview");
  // Account pages and the assistant stay usable with a compact banner.
  await page.goto("/#/settings");
  await expect(page.getByRole("heading", { level: 1, name: "Preferences" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Your workspace access is pending" })).toBeVisible();
  // Sample data remains one click away.
  await page.goto("/#/");
  await page.getByRole("button", { name: "Explore sample data" }).click();
  await expect(page.getByRole("heading", { name: "Operational overview" })).toBeVisible();
});

test("shipments lead with creating a shipment and never show a dead-end dialog", async ({ page }) => {
  await liveSession(page, "admin");
  await page.goto("/#/supply-chain/shipments");
  const create = page.getByRole("button", { name: "Create shipment" });
  await expect(create).toBeVisible();
  await expect(create).toHaveClass(/bg-primary/);
  await expect(page.getByRole("button", { name: "Connect shipment source" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Connect a carrier" })).toHaveAttribute("href", /#\/infrastructure\/integrations$/);
});

test("roles without integration access do not see the carrier link", async ({ page }) => {
  await liveSession(page, "analyst");
  await page.goto("/#/supply-chain/shipments");
  await expect(page.getByRole("heading", { level: 1, name: "Shipments" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Connect a carrier" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Create shipment" })).toHaveCount(0);
});

test("shipment detail shows status beside the reference and the route with its due date", async ({ page }) => {
  await liveSession(page, "admin");
  await page.goto("/#/supply-chain/shipments/77");
  const header = page.locator(".page-header");
  await expect(header.getByRole("heading", { level: 1, name: "LIVE-TRACK-77" })).toBeVisible();
  await expect(header.getByText("In transit", { exact: true })).toBeVisible();
  await expect(header.getByText(/Harare → Bulawayo · Due /)).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Plan and dispatch" })).toBeVisible();
});

test("account pages offer the Onesa account instead of disabled controls", async ({ page }) => {
  await liveSession(page, "admin");
  await page.goto("/#/settings");
  await expect(page.getByRole("heading", { level: 1, name: "Preferences" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Unavailable" })).toHaveCount(0);
  await expect(page.getByText("Demo shipment alerts")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Manage administrators" })).toHaveAttribute("href", "https://account.onesa.eu/admin?product=logistics");
  await page.goto("/#/profile");
  await expect(page.getByText("Session status")).toHaveCount(0);
  await expect(page.getByText("Email verification")).toHaveCount(0);
  await expect(page.locator('input[type="file"]')).toHaveCount(0);
  for (const name of ["Help", "Privacy", "Impressum"])
    await expect(page.getByRole("contentinfo").getByRole("link", { name, exact: true })).toBeVisible();
});

test("the Onesa lockup is named once and fits the 320 px drawer and sign-in card", async ({ page }) => {
  await isolate(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/#/login");
  const entry = page.getByRole("img", { name: "Onesa Smart Logistics" }).first();
  await expect(entry).toBeVisible();
  await loginDemo(page);
  await page.getByRole("button", { name: "Open navigation menu" }).click();
  const drawer = page.getByRole("dialog", { name: "Main navigation" });
  const home = drawer.getByRole("link", { name: "Onesa Smart Logistics", exact: true });
  await expect(home).toBeVisible();
  const [lockup, panel] = await Promise.all([
    home.getByRole("img").boundingBox(),
    drawer.boundingBox(),
  ]);
  expect(lockup!.x + lockup!.width).toBeLessThanOrEqual(panel!.x + panel!.width);
  await expect(home.locator(".onesa-lockup-product")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});
