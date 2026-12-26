import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { liveOrder, liveShipment, navigate } from "./helpers";

const hosted = "https://logistics.example.invalid";
const authorize = "https://identity.example.test/authorize";

/**
 * Serve the built pages on a hosted name with a working API behind them, and
 * record every request that is not one of the site's own files. The demo must
 * leave that list empty even though the API would answer.
 */
async function openHosted(
  page: Page,
  baseURL: string | undefined,
  path: string,
  user: { id: string; name: string; email: string; role: string } | null = null
) {
  const requests: string[] = [];
  page.on("request", request => {
    const url = new URL(request.url());
    if (!["http:", "https:"].includes(url.protocol)) return;
    if (
      url.origin !== hosted ||
      !/^\/(?:$|demo$|(?:assets|fonts|images|opening)\/|[\w.-]+\.(?:png|svg|ico|webmanifest)$)/.test(
        url.pathname
      )
    )
      requests.push(`${request.method()} ${url.pathname}`);
  });
  const starts: unknown[] = [];
  const list = (items: unknown[]) => ({
    json: { items, total: items.length, limit: 500, offset: 0 },
  });
  await page.route(/^https:/, route => route.abort());
  await page.route(authorize, route => route.fulfill({ body: "Onesa sign-in" }));
  await page.route(hosted + "/**", async route => {
    const url = new URL(route.request().url());
    switch (url.pathname) {
      case "/api/auth/session-state":
        return route.fulfill({ json: { user } });
      case "/api/auth/onesa/config":
        return route.fulfill({ json: { enabled: true, signup: true } });
      case "/api/auth/onesa/start":
        starts.push(route.request().postDataJSON());
        return route.fulfill({ json: { url: authorize } });
      case "/api/operations/shipments":
        return route.fulfill(list([liveShipment]));
      case "/api/operations/orders":
        return route.fulfill(list([liveOrder]));
    }
    if (url.pathname.startsWith("/api/")) return route.fulfill(list([]));
    // Every other path is the single page, as on the real host.
    const file = /\.\w+$/.test(url.pathname) ? url.pathname : "/";
    return route.fulfill({
      response: await page.request.get(new URL(file, baseURL).href),
    });
  });
  await page.goto(hosted + path);
  return { requests, starts };
}

const h1 = (page: Page, name: string) =>
  page.getByRole("heading", { level: 1, name, exact: true });
const demoBar = (page: Page) =>
  page.getByRole("region", { name: "About this demo" });
const storage = (page: Page) =>
  page.evaluate(() => ({
    cookies: document.cookie,
    local: Object.keys(localStorage),
    session: Object.keys(sessionStorage),
  }));

test("a visitor opens the demo from the first page and finds a late shipment, with no account and no data request", async ({
  page,
  baseURL,
}) => {
  const { requests } = await openHosted(page, baseURL, "/");
  await expect(page.getByRole("link", { name: "Explore the demo" })).toBeInViewport();
  // The first page asks once whether somebody is signed in; the demo never does.
  await expect
    .poll(() => [...requests].sort())
    .toEqual(["GET /api/auth/onesa/config", "GET /api/auth/session-state"]);
  requests.length = 0;

  await page.getByRole("link", { name: "Explore the demo" }).click();
  await expect(page).toHaveURL(hosted + "/#/demo");
  await expect(h1(page, "Operational overview")).toBeVisible();
  await expect(demoBar(page)).toContainText("Demo with sample data");

  // Late shipments lead, the exception first.
  const attention = page.locator(".exception-cards article");
  await expect(attention).toHaveCount(3);
  await expect(attention.first()).toContainText("SHP-4420");
  await expect(attention.first()).toContainText("5 days late");

  const finder = page.getByRole("region", { name: "Find a shipment" });
  await expect(finder.getByRole("link", { name: "SHP-9921" })).toBeVisible();
  await finder.getByRole("searchbox").fill(" shp-9921 ");
  await finder.getByRole("button", { name: "Track" }).click();
  await expect(h1(page, "SHP-9921")).toBeVisible();
  await expect(page.getByText(/3 days late/)).toBeVisible();
  await expect(page.locator(".chronology-context")).toContainText("Delayed");
  await expect(page.locator(".geographic-map circle")).toHaveCount(1);

  await page.reload();
  await expect(h1(page, "SHP-9921")).toBeVisible();
  await expect(demoBar(page)).toBeVisible();
  await page.getByRole("link", { name: "Back to overview" }).click();
  await expect(h1(page, "Operational overview")).toBeVisible();

  // A partial number searches the list instead of failing.
  await finder.getByRole("searchbox").fill("SHP-11");
  await finder.getByRole("button", { name: "Track" }).click();
  await expect(page.getByText("9 matching · 1 need attention")).toBeVisible();
  await navigate(page, "Orders");
  await expect(page.getByText("9 matching orders")).toBeVisible();
  await navigate(page, "Analytics");
  await expect(page.getByRole("button", { name: /Filter carrier Railmora/ })).toBeVisible();
  await navigate(page, "Assistant");
  await page.getByRole("button", { name: "Which shipments need attention?" }).click();
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByRole("log")).toContainText("SHP-4420");

  expect(requests).toEqual([]);
  expect(await storage(page)).toEqual({ cookies: "", local: [], session: [] });
});

test("changes stay in the tab, are described honestly and are gone after a reload", async ({
  page,
  baseURL,
}) => {
  const { requests } = await openHosted(page, baseURL, "/#/demo/supply-chain/shipments");
  const create = async (reference: string) => {
    await page.getByRole("button", { name: "Create shipment" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("disappears when you reload");
    await dialog.getByLabel("Tracking reference").fill(reference);
    await dialog.getByLabel("Origin").fill("Leeds, United Kingdom");
    await dialog.getByLabel("Destination").fill("Porto, Portugal");
    await dialog.getByRole("button", { name: "Save shipment" }).click();
    return dialog;
  };
  const taken = await create("shp-9921");
  await expect(taken.getByRole("status")).toHaveText(
    "A shipment with this tracking reference already exists."
  );
  await taken.getByRole("button", { name: "Cancel" }).click();
  await create("TRY-1");
  await expect(h1(page, "TRY-1")).toBeVisible();
  await page.getByRole("link", { name: "Tracking", exact: true }).click();
  await expect(page.locator(".event-row")).toHaveCount(1);
  await expect(page.locator(".event-row")).toContainText("Entered manually");

  await navigate(page, "Recommendations");
  await page.getByRole("button", { name: "Acknowledge review" }).click();
  await expect(
    page.getByText("Saved in this tab until you reload. No live shipment was changed.")
  ).toBeVisible();
  await navigate(page, "Shipments");
  await expect(page.getByText("21 matching · 3 need attention")).toBeVisible();
  await navigate(page, "Recommendations");
  await expect(page.getByText("Review acknowledged", { exact: true })).toBeVisible();
  expect(await storage(page)).toEqual({ cookies: "", local: [], session: [] });

  await page.reload();
  await expect(page.getByRole("button", { name: "Acknowledge review" })).toBeEnabled();
  await navigate(page, "Shipments");
  await expect(page.getByText("20 matching · 3 need attention")).toBeVisible();
  expect(requests).toEqual([]);
});

test("what needs an account says so and leads to the real sign-in, and leaving returns to the first page", async ({
  page,
  baseURL,
}) => {
  const { requests, starts } = await openHosted(page, baseURL, "/demo");
  // The short address opens the demo too.
  await expect(page).toHaveURL(hosted + "/#/demo");
  await expect(h1(page, "Operational overview")).toBeVisible();
  for (const name of ["Account menu", "Refresh records"])
    await expect(page.getByRole("button", { name })).toHaveCount(0);
  await expect(page.getByLabel("Data mode")).toHaveCount(0);
  for (const [path, title] of [
    ["/settings", "Preferences"],
    ["/profile", "Profile"],
    ["/infrastructure/integrations", "Integrations"],
    ["/infrastructure/health", "Service health"],
  ]) {
    await page.goto(hosted + "/#/demo" + path);
    await expect(h1(page, title)).toBeVisible();
    await expect(page.getByText("This page works with your own account")).toBeVisible();
  }
  await page.goto(hosted + "/#/demo/supply-chain/shipments/1");
  await expect(page.getByText(/Quotes, drivers and warehouse stock/)).toBeVisible();
  expect(requests).toEqual([]);

  await demoBar(page).getByRole("link", { name: "Leave demo" }).click();
  await expect(h1(page, "Every load finds its way.")).toBeVisible();
  await expect(demoBar(page)).toHaveCount(0);
  expect(starts).toEqual([]);

  await page.goBack();
  await navigate(page, "Orders");
  await page
    .getByRole("main")
    .getByRole("button", { name: "Sign in", exact: true })
    .click();
  await expect(page).toHaveURL(authorize);
  // The real workspace opens at the same section, never at a sample record.
  expect(starts).toEqual([{ returnTo: "#/supply-chain/orders" }]);
});

test("a signed-in person sees the demo and gets their own workspace back untouched", async ({
  page,
  baseURL,
}) => {
  const { requests, starts } = await openHosted(page, baseURL, "/#/supply-chain/shipments", {
    id: "live-fixture",
    name: "Live Fixture",
    email: "fixture@example.test",
    role: "admin",
  });
  const own = page.getByRole("link", { name: "LIVE-TRACK-77", exact: true }).filter({ visible: true });
  await expect(own).toBeVisible();
  const before = await storage(page);
  // Let the workspace finish its own reads before watching the demo.
  await page.waitForLoadState("networkidle");
  requests.length = 0;

  await page.evaluate(() => (window.location.hash = "#/demo/supply-chain/shipments"));
  await expect(demoBar(page)).toBeVisible();
  await expect(page.getByText("20 matching · 3 need attention")).toBeVisible();
  await expect(own).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("20 matching · 3 need attention")).toBeVisible();
  expect(requests).toEqual([]);

  // "Sign in" recognises the session and simply opens their workspace.
  await demoBar(page).getByRole("button", { name: "Sign in" }).click();
  await expect(own).toBeVisible();
  await expect(demoBar(page)).toHaveCount(0);
  await expect(page.getByLabel("Data mode")).toHaveValue("live");
  expect(starts).toEqual([]);
  expect(await storage(page)).toEqual(before);
});

test("a look at the demo keeps the page someone was signing in for", async ({
  page,
  baseURL,
}) => {
  const record = "/#/supply-chain/shipments/42";
  const { starts } = await openHosted(page, baseURL, record);
  await page.getByRole("link", { name: "Explore the demo" }).click();
  await expect(page).toHaveTitle("Overview demo | Onesa Logistics");
  await demoBar(page).getByRole("link", { name: "Leave demo" }).click();
  await expect(h1(page, "Every load finds its way.")).toBeVisible();
  await expect(page).toHaveURL(hosted + record);
  await expect(page).toHaveTitle(
    "Onesa Logistics | Shipment Tracking and Delivery"
  );
  await page
    .getByRole("link", { name: "Open in the demo (order management)" })
    .click();
  await expect(h1(page, "Orders")).toBeVisible();
  await demoBar(page).getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(authorize);
  expect(starts).toEqual([{ returnTo: "#/supply-chain/shipments/42" }]);
});

test("an abandoned sign-in never takes a visitor out of the demo or starts later", async ({
  page,
  baseURL,
}) => {
  const { starts } = await openHosted(page, baseURL, "/#/demo");
  const config = hosted + "/api/auth/onesa/config";
  await page.route(config, route => route.fulfill({ status: 503, json: {} }));
  await demoBar(page).getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Sign-in is unavailable.")).toBeVisible();
  await page.unroute(config);
  await page.getByRole("link", { name: "Explore the demo" }).click();
  await demoBar(page).getByRole("link", { name: "Leave demo" }).click();
  // Ready to sign in again, but only when asked.
  await expect(page.getByRole("button", { name: "Create account" })).toBeEnabled();
  await expect(h1(page, "Every load finds its way.")).toBeVisible();
  expect(starts).toEqual([]);

  let answer = () => {};
  const held = new Promise<void>(resolve => (answer = resolve));
  await page.route(hosted + "/api/auth/onesa/start", async route => {
    await held;
    await route.fulfill({ json: { url: authorize } });
  });
  const reply = page.waitForResponse("**/api/auth/onesa/start");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("Opening sign-in…")).toBeVisible();
  await page.getByRole("link", { name: "Explore the demo" }).click();
  await expect(h1(page, "Operational overview")).toBeVisible();
  answer();
  await (await reply).finished();
  await navigate(page, "Orders");
  await expect(h1(page, "Orders")).toBeVisible();
  await expect(page).toHaveURL(hosted + "/#/demo/supply-chain/orders");
});

test("the finder keeps the overview's selection and the map marks the chosen shipment", async ({
  page,
  baseURL,
}) => {
  await openHosted(page, baseURL, "/#/demo");
  const finder = page.getByRole("region", { name: "Find a shipment" });
  const track = finder.getByRole("button", { name: "Track" });
  const period = page.getByLabel("Overview period", { exact: true });
  await expect(track).toBeDisabled();
  await finder.getByRole("searchbox").fill("  ");
  await expect(track).toBeDisabled();
  await period.selectOption("90");
  await finder.getByRole("searchbox").fill("SHP-9921");
  await track.click();
  await expect(h1(page, "SHP-9921")).toBeVisible();
  await page.getByRole("link", { name: "Back to overview" }).click();
  await expect(period).toHaveValue("90");
  await finder.getByRole("link", { name: "SHP-4420" }).click();
  await expect(h1(page, "SHP-4420")).toBeVisible();
  await page.getByRole("link", { name: "Back to overview" }).click();
  await expect(period).toHaveValue("90");

  if ((page.viewportSize()?.width ?? 1200) < 901)
    await page.getByRole("button", { name: "Explore map", exact: true }).click();
  await page
    .getByLabel("Inspect shipment location", { exact: true })
    .selectOption("2");
  const radius = (marker: SVGElement) => parseFloat(getComputedStyle(marker).r);
  const chosen = page.locator(".geographic-map circle.is-selected");
  await expect(chosen).toHaveCount(1);
  expect(await chosen.evaluate(radius)).toBeGreaterThan(
    1.3 *
      (await page
        .locator(".geographic-map circle:not(.is-selected)")
        .first()
        .evaluate(radius))
  );
});

test("a signed-in person sees overdue shipments as late and chooses between two with one number", async ({
  page,
  baseURL,
}) => {
  await openHosted(page, baseURL, "/#/login", {
    id: "live-fixture",
    name: "Live Fixture",
    email: "fixture@example.test",
    role: "admin",
  });
  const days = (count: number) =>
    new Date(Date.now() - count * 86_400_000).toISOString();
  // The carrier reported a delay but never a new arrival time.
  const carrier = {
    ...liveShipment,
    status: "delayed",
    createdAt: days(12),
    promisedArrival: days(9),
    estimatedArrival: days(9),
  };
  const manual = {
    ...carrier,
    id: 78,
    status: "pending",
    provider: "workspace-operator",
    createdAt: days(1),
  };
  const items = [manual, carrier];
  await page.route("**/api/operations/shipments?**", route =>
    route.fulfill({
      json: { items, total: items.length, limit: 500, offset: 0 },
    })
  );
  await page.goto(hosted + "/#/");
  await expect(page.locator(".exception-cards article")).toContainText(
    "9 days late"
  );
  const finder = page.getByRole("region", { name: "Find a shipment" });
  await finder.getByRole("searchbox").fill("live-track-77");
  await finder.getByRole("button", { name: "Track" }).click();
  await expect(h1(page, "Shipments")).toBeVisible();
  await expect(page).toHaveURL(/shipments\?q=live-track-77$/);
  await expect(page.getByText("2 matching · 1 need attention")).toBeVisible();
});

for (const scheme of ["light", "dark"] as const)
  test(`the demo fits a phone and meets WCAG 2.2 AA (${scheme})`, async ({ page, baseURL }) => {
    test.slow();
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    if ((page.viewportSize()?.width ?? 1200) < 768)
      await page.setViewportSize({ width: 390, height: 844 });
    await openHosted(page, baseURL, "/#/demo");
    for (const [path, title] of [
      ["", "Operational overview"],
      ["/supply-chain/shipments", "Shipments"],
      ["/supply-chain/shipments/2/tracking", "SHP-9921"],
      ["/supply-chain/orders", "Orders"],
      ["/insights/analytics", "Analytics"],
      ["/insights/recommendations", "Recommendations"],
      ["/settings", "Preferences"],
    ]) {
      await page.goto(hosted + "/#/demo" + path);
      await expect(h1(page, title)).toBeVisible();
      await expect(demoBar(page)).toBeInViewport({ ratio: 1 });
      await page.waitForLoadState("networkidle");
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        `${title} fits the width`
      ).toBe(true);
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(violations.map(v => `${title}: ${v.id} ${v.nodes[0]?.target}`)).toEqual([]);
    }
    // The bar and its ways out stay in reach while scrolling.
    await page.goto(hosted + "/#/demo");
    await expect(h1(page, "Operational overview")).toBeVisible();
    await page.mouse.move(180, 500);
    await page.mouse.wheel(0, 1200);
    await expect(demoBar(page).getByRole("button", { name: "Sign in" })).toBeInViewport({ ratio: 1 });
  });
