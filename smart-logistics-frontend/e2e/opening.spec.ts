import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { isolate } from "./helpers";

const hosted = "https://logistics.example.invalid";

/** Serve the built pages on a hosted name, where sign-in runs through Onesa. */
async function openHosted(page: Page, baseURL: string | undefined, path = "/") {
  await page.route(hosted + "/**", async route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/auth/session-state")
      return route.fulfill({ json: { user: null } });
    if (url.pathname === "/api/auth/onesa/config")
      return route.fulfill({ json: { enabled: true, signup: true } });
    if (url.pathname.startsWith("/api/")) return route.fulfill({ status: 401 });
    return route.fulfill({
      response: await page.request.get(
        new URL(url.pathname + url.search, baseURL).href
      ),
    });
  });
  await page.goto(hosted + path);
}

const fitsWidth = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

for (const [width, height] of [
  [390, 844],
  [375, 667],
  [320, 568],
] as const)
  test(`the demo and sign-in are in the first view at ${width}x${height}`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width, height });
    await openHosted(page, baseURL);
    const signIn = page.getByRole("button", { name: "Sign in", exact: true });
    await expect(signIn).toBeInViewport({ ratio: 1 });
    expect((await signIn.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(
      page.getByText("Live data appears once an administrator adds you")
    ).toBeVisible();
    expect(await fitsWidth(page)).toBe(true);
    const demo = page.getByRole("link", { name: "Explore the demo", exact: true });
    await expect(demo).toBeInViewport({ ratio: 1 });
    await expect(demo).toHaveAttribute("href", "#/demo");
    await expect(
      page.getByRole("button", { name: "Create account", exact: true })
    ).toBeInViewport({ ratio: 1 });
    // Sign-in stays on the same row as the product name.
    const lockup = await page
      .getByRole("img", { name: "Onesa Logistics" })
      .first()
      .boundingBox();
    const box = await signIn.boundingBox();
    expect(box!.x).toBeGreaterThan(lockup!.x + lockup!.width);
    expect(box!.y).toBeLessThan(lockup!.y + lockup!.height);
    // Text at twice the size still reflows into one column.
    await page.addStyleTag({ content: "html { font-size: 200% }" });
    await expect(signIn).toBeVisible();
    await expect(demo).toBeVisible();
    expect(await fitsWidth(page)).toBe(true);
  });

for (const colorScheme of ["light", "dark"] as const)
  test(`the first page and its tour meet WCAG 2.2 AA (${colorScheme})`, async ({
    page,
    baseURL,
  }) => {
    test.slow();
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await openHosted(page, baseURL);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations.map(v => v.id)).toEqual([]);
  });

test("the tour shows sample screens and each one opens in the demo", async ({
  page,
  baseURL,
}) => {
  await openHosted(page, baseURL, "/#/login");
  await expect(
    page.getByRole("heading", { level: 2, name: "Made for freight teams" })
  ).toBeVisible();
  await expect(
    page.getByText("Open any screen with sample data. No account needed.")
  ).toBeVisible();
  const screens = page.locator(".entry-features img");
  await expect(screens).toHaveCount(6);
  for (const screen of await screens.all()) {
    await screen.scrollIntoViewIfNeeded();
    await expect
      .poll(() => screen.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
    await expect(screen).toHaveAttribute("alt", /sample/);
  }
  for (const [area, title] of [
    ["operational overview", "Operational overview"],
    ["shipment tracking", "Shipments"],
    ["order management", "Orders"],
    ["logistics analytics", "Analytics"],
    ["exception review", "Recommendations"],
    ["logistics assistant", "Assistant"],
  ]) {
    await page
      .getByRole("link", { name: `Open in the demo (${area})`, exact: true })
      .click();
    await expect(
      page.getByRole("heading", { level: 1, name: title, exact: true })
    ).toBeVisible();
    await page.goBack();
  }
});

test("account pages reflow on a small phone and meet WCAG 2.2 AA", async ({
  page,
}) => {
  test.slow();
  await page.setViewportSize({ width: 320, height: 568 });
  await isolate(page);
  for (const [path, heading] of [
    ["/#/login", "Every load finds its way."],
    ["/#/register", "Create an Account"],
    ["/#/forgot-password", "Forgot your password?"],
    ["/?token=synthetic.reset.token#/reset-password", "Reset Password"],
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    expect(await fitsWidth(page), path).toBe(true);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      results.violations.map(v => v.id),
      path
    ).toEqual([]);
  }
});
