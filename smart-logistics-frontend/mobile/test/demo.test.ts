import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { demoAddress, openDemo } from "../src/demo";

test("the demo opens in the browser, and the address is shown if it cannot", async () => {
  const opened: string[] = [];
  const alerts: string[][] = [];
  const alert = (...words: string[]) => void alerts.push(words);
  await openDemo(async url => opened.push(url), alert);
  assert.deepEqual(opened, ["https://logistics.onesa.eu/demo"]);
  assert.deepEqual(alerts, []);
  await openDemo(async () => {
    throw new Error("No browser");
  }, alert);
  assert.deepEqual(alerts, [
    ["Page not opened", `Open ${demoAddress} in your browser.`],
  ]);
});

test("people who are not signed in can look around first, after the other ways in", () => {
  const app = readFileSync("App.tsx", "utf8");
  const first = app.slice(app.indexOf("<Opening\n"), app.indexOf("</Opening>"));
  // Only the button, announced as a link because it opens a web page.
  assert.match(
    first,
    /kind="quiet"\s+role="link"\s+theme=\{openingTheme\}\s+onPress=\{\(\) =>\s+void openDemo\(url => Linking\.openURL\(url\), Alert\.alert\)\s+\}\s+>\s+Look around first\s+<\/OpeningButton>/
  );
  assert.doesNotMatch(first, /No account needed/i);
  assert.ok(first.indexOf("Sign up") < first.indexOf("Look around first"));
  // The demo is the one place with sample records; the app has none of its own.
  assert.doesNotMatch(app, /See inside|sample/i);
});

test("the headline starts below the truck, and the demo button is a full touch target", () => {
  const opening = readFileSync("src/Opening.tsx", "utf8");
  assert.match(opening, /marginTop: wide \? 24 : artHeight \* 0\.45 /);
  assert.match(opening, /quiet: \{ minHeight: 44,/);
});
