import { describe, expect, it } from "vitest";
import {
  byUrgency,
  isException,
  lateBy,
  normalizeShipment,
  performance,
} from "./workspace";

const now = "2026-12-19T12:00:00.000Z";
const shipment = (trackingNumber: string, fields: Record<string, unknown>) =>
  normalizeShipment({ id: 1, trackingNumber, status: "delayed", ...fields });

describe("late shipments", () => {
  const overdue = shipment("NO-NEW-ESTIMATE", {
    promisedArrival: "2026-12-10T12:00:00Z",
    estimatedArrival: "2026-12-10T12:00:00Z",
  });
  const cleared = shipment("ESTIMATE-WITHDRAWN", {
    promisedArrival: "2026-12-14T12:00:00Z",
    estimatedArrival: null,
  });
  const slipped = (hours: number) =>
    shipment(`SLIPPED-${hours}`, {
      promisedArrival: "2026-12-22T00:00:00Z",
      estimatedArrival: `2026-12-22T0${hours}:00:00Z`,
    });

  it("counts an arrival time that has passed up to now", () => {
    expect(lateBy(overdue, now)).toBe("9 days late");
    expect(lateBy(cleared, now)).toBe("5 days late");
    // A later estimate than now still decides.
    expect(lateBy(slipped(3), now)).toBe("3 hours late");
  });

  it("does not call a shipment late before its time, or without one", () => {
    expect(lateBy(overdue, "2026-12-10T08:00:00Z")).toBeNull();
    expect(lateBy(cleared, "2026-12-14T08:00:00Z")).toBeNull();
    expect(lateBy(shipment("NO-DATES", {}), now)).toBeNull();
  });

  it("falls back to the estimate when no promise was recorded", () => {
    const older = shipment("NO-PROMISE", {
      estimatedArrival: "2026-12-17T12:00:00Z",
    });
    expect(lateBy(older, now)).toBe("2 days late");
    expect(lateBy(older, "2026-12-16T12:00:00Z")).toBeNull();
  });

  it("puts the longest overdue first, after exceptions", () => {
    const exception = shipment("EXCEPTION", { status: "exception" });
    const items = [slipped(2), slipped(4), cleared, exception, overdue];
    expect(
      items
        .filter(isException)
        .sort(byUrgency(now))
        .map(s => s.trackingNumber)
    ).toEqual([
      "EXCEPTION",
      "NO-NEW-ESTIMATE",
      "ESTIMATE-WITHDRAWN",
      "SLIPPED-4",
      "SLIPPED-2",
    ]);
  });

  it("never calls a delivered or cancelled shipment late", () => {
    const moved = {
      promisedArrival: "2026-12-10T12:00:00Z",
      estimatedArrival: "2026-12-12T12:00:00Z",
    };
    const delivered = shipment("DELIVERED", {
      ...moved,
      status: "delivered",
      actualArrival: "2026-12-10T09:00:00Z",
    });
    expect(lateBy(delivered, now)).toBeNull();
    expect(performance([delivered]).rate).toBe(100);
    expect(
      lateBy(shipment("CANCELLED", { ...moved, status: "cancelled" }), now)
    ).toBeNull();
  });
});
