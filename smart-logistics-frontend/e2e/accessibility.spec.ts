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

test("live screens and account pages meet WCAG 2.2 AA", async ({ page }) => {
  test.slow();
  await liveSession(page);
  for (const path of ["/#/", "/#/supply-chain/shipments", "/#/supply-chain/shipments/77", "/#/settings", "/#/profile"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expectAccessible(page, path);
  }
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
