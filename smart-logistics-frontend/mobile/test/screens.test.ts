import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { deleteAccount } from "../src/config";
import { dark, light, lockupTint, openingTheme } from "../src/palette";

const channel = (value: number) =>
  value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i =>
    channel(parseInt(hex.slice(i, i + 2), 16) / 255)
  ) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (hi + 0.05) / (lo + 0.05);
};

test("text is readable in light and dark appearance", () => {
  for (const c of [light, dark]) {
    const pairs: [string, string][] = [
      [c.text, c.ground],
      [c.text, c.surface],
      [c.text, c.tint],
      [c.muted, c.ground],
      [c.muted, c.surface],
      [c.muted, c.tint],
      [c.accent, c.ground],
      [c.accent, c.surface],
      [c.onAccent, c.accent],
      [c.notice, c.noticeGround],
    ];
    for (const [text, ground] of pairs)
      assert.ok(contrast(text, ground) >= 4.5, `${text} on ${ground}`);
    // Field and button outlines need 3:1.
    assert.ok(contrast(c.control, c.surface) >= 3);
    assert.ok(contrast(c.control, c.ground) >= 3);
  }
  const { ink, accent, onAccent, text, soft } = openingTheme;
  assert.ok(contrast(text, ink) >= 4.5);
  assert.ok(contrast(soft, ink) >= 4.5);
  assert.ok(contrast(lockupTint, ink) >= 4.5);
  assert.ok(contrast(onAccent, accent) >= 4.5);
});

test("the first screen keeps every way in and says when live data appears", () => {
  const app = readFileSync("App.tsx", "utf8");
  for (const text of [
    "Every load finds its way.",
    "Sign in",
    "Sign up",
    "Request administrator access",
    "See inside",
    "Privacy",
    "Live data appears once an administrator adds you to a workspace.",
  ])
    assert.ok(app.includes(text), text);
  // The tour is always marked as sample data.
  const tour = readFileSync("src/SampleTour.tsx", "utf8");
  assert.match(tour, /<Status>Sample record<\/Status>/);
});

test("an unconfirmed email is not called a cancelled sign-in", () => {
  const app = readFileSync("App.tsx", "utf8");
  for (const [code, text] of [
    ["onesa_cancelled", "Sign-in was cancelled."],
    ["onesa_verify", "Confirm your email address first."],
    ["onesa_denied", "Onesa did not open Logistics for this account. If you have just signed up, confirm your email address first."],
  ] as const)
    assert.match(
      app,
      new RegExp(`"${code}"\\)\\s+return setInfo\\(\\s*"${text}`)
    );
});

test("screens use the app's own controls, not the platform default button", () => {
  const files = [
    "App.tsx",
    ...readdirSync("src")
      .filter(name => name.endsWith(".tsx"))
      .map(name => "src/" + name),
  ];
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    const imports =
      source.match(/import \{([^}]*)\} from "react-native"/)?.[1] ?? "";
    assert.doesNotMatch(imports, /\bButton\b/, file);
  }
});

test("the keyboard leaves every field in view", () => {
  // Every field is on the scrolling page of App.tsx. Android needs the page to
  // end above the keyboard; the iPhone insets the page itself, so never both.
  const app = readFileSync("App.tsx", "utf8");
  assert.match(
    app,
    /<KeyboardAvoidingView\s+behavior="padding"\s+enabled=\{Platform\.OS === "android"\}\s+style=\{shell\.safe\}\s*>\s*<ScrollView\s+ref=\{page\}\s+automaticallyAdjustKeyboardInsets\s/
  );
  assert.match(
    app,
    /<\/ScrollView>\s*<\/KeyboardAvoidingView>\s*<\/SafeAreaView>/
  );
  const withInput = readdirSync("src").filter(name =>
    readFileSync("src/" + name, "utf8").includes("<TextInput")
  );
  assert.deepEqual(withInput, ["ui.tsx"]);
  // On iPhone a long text moves the page along instead of growing behind the keyboard.
  assert.match(
    readFileSync("src/ui.tsx", "utf8"),
    /<TextInput[^>]*scrollEnabled=\{!multiline\}/
  );
  assert.doesNotMatch(readFileSync("src/Opening.tsx", "utf8"), /<Field/);
});

test("people can delete their account signed in or not", () => {
  const url = new URL(deleteAccount);
  assert.equal(
    url.origin + url.pathname,
    "https://account.onesa.eu/delete-account"
  );
  const app = readFileSync("App.tsx", "utf8");
  const [opening, workspace, ...rest] = app.split(
    "  const current = areas.find"
  );
  assert.equal(rest.length, 0);
  for (const screen of [opening, workspace])
    assert.match(screen!, /Linking\.openURL\(deleteAccount\)/);
});
