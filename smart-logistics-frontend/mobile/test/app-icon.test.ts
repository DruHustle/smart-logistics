import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("iOS, Android and adaptive launchers use high-resolution Logistics icon", () => {
  const { expo } = JSON.parse(readFileSync("app.json", "utf8"));
  const { ios, android } = expo;
  for (const path of [
    ios.icon ?? expo.icon,
    android.icon ?? expo.icon,
  ]) {
    assert.equal(path, "./assets/icon.png");
  }
  const png = readFileSync(expo.icon);
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(png.readUInt32BE(16), png.readUInt32BE(20));
  assert.ok(png.readUInt32BE(16) >= 1024);
  assert.equal(png[24], 8, "8-bit channel depth");
  assert.equal(png[25], 2, "RGB without an alpha channel");

  // Render icon.svg without its background using viewBox="-8 -8 144 144".
  const adaptive = android.adaptiveIcon;
  assert.equal(adaptive.backgroundColor, "#063E51");
  assert.equal(adaptive.foregroundImage, "./assets/adaptive-icon.png");
  const layer = readFileSync(adaptive.foregroundImage);
  assert.equal(layer.readUInt32BE(16), 1024);
  assert.equal(layer.readUInt32BE(20), 1024);
  assert.equal(layer[25], 6, "RGBA foreground");
});
