import { test } from "node:test";
import assert from "node:assert/strict";
import { dateTime, eventName, sentence, units } from "../src/format";

test("stored values are shown as words", () => {
  assert.equal(sentence("in_transit"), "In transit");
  assert.equal(sentence("open"), "Open");
  assert.equal(units(1), "1 unit");
  assert.equal(units(12), "12 units");
});

test("known tracking events have a name and unknown ones stay as received", () => {
  assert.equal(eventName("shipment.location"), "Location reported");
  assert.equal(eventName("out_for_delivery"), "Out for delivery");
  assert.equal(eventName("customs.hold"), "customs.hold");
});

test("times carry their zone and other text stays as received", () => {
  assert.equal(dateTime("2026-10-04T08:40:00Z"), "4 Oct 2026, 08:40 UTC");
  assert.equal(dateTime("not recorded"), "not recorded");
});
