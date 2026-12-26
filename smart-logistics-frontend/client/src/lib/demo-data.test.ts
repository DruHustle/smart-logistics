import { describe, expect, it } from "vitest";
import { sampleWorkspace } from "./demo-data";
import { byUrgency, isException, isStale, lateBy } from "./workspace";

const time = (value: string | null) => Date.parse(value!);

describe("sample workspace", () => {
  // The samples are relative to the hour, so check every hour of a day that
  // also crosses a month, a year and a leap day.
  const hours = ["2026-12-31", "2028-02-29"].flatMap(date =>
    Array.from({ length: 24 }, (_, hour) =>
      new Date(Date.parse(date) + hour * 3600_000).toISOString()
    )
  );

  it("tells one consistent story whatever the hour", () => {
    for (const asOf of hours) {
      const { shipments, orders, events } = sampleWorkspace(asOf);
      for (const s of shipments) {
        const at = `${s.trackingNumber} at ${asOf}`;
        const history = events(s.id).map(e => time(e.occurredAt));
        expect(history, at).toEqual([...history].sort((a, b) => b - a));
        expect(new Set(history).size, at).toBe(history.length);
        expect(history[0], at).toBeLessThanOrEqual(time(asOf));
        expect(history.at(-1), at).toBe(time(s.createdAt));
        expect(time(s.observedAt), at).toBe(history[0]);
        const arrived = s.status === "Delivered";
        expect(!!s.actualArrival, at).toBe(arrived);
        if (!arrived)
          expect(time(s.estimatedArrival), at).toBeGreaterThan(time(asOf));
        expect(!!lateBy(s, asOf), at).toBe(isException(s));
        expect(s.latitude !== null, at).toBe(
          !["Delivered", "Pending"].includes(s.status)
        );
      }
      for (const o of orders)
        expect(time(o.createdAt)).toBeLessThan(time(asOf));
    }
  });

  it("puts the exception first, then the longest delay", () => {
    const { shipments } = sampleWorkspace(hours[9]);
    const urgent = shipments.filter(isException).sort(byUrgency(hours[9]));
    expect(urgent.map(s => [s.trackingNumber, lateBy(s, hours[9])])).toEqual([
      ["SHP-4420", "5 days late"],
      ["SHP-9921", "3 days late"],
      ["SHP-1104", "2 days late"],
    ]);
    expect(
      shipments.filter(s => isStale(s, hours[9])).map(s => s.trackingNumber)
    ).toEqual(["SHP-9921"]);
  });

  it("names no real carrier", () => {
    const { shipments } = sampleWorkspace(hours[0]);
    expect([...new Set(shipments.map(s => s.carrier))].sort()).toEqual([
      "Brinmarra Ocean Line",
      "Halvenor Sea Freight",
      "Railmora",
      "Rovanta Road Freight",
      "Skylarq Air Cargo",
    ]);
  });
});
