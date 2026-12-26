import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Search } from "lucide-react";
import { Button } from "./ui/button";
import type { Shipment } from "@/lib/workspace";

const tracking = (shipment: Shipment) =>
  `/supply-chain/shipments/${encodeURIComponent(shipment.id)}/tracking?return=/`;

/** Straight to one shipment by its number; anything else searches the list. */
export function ShipmentFinder({
  shipments,
  examples = [],
}: {
  shipments: Shipment[];
  /** Sample shipments to offer when a visitor has no number of their own. */
  examples?: Shipment[];
}) {
  const [, navigate] = useLocation();
  const [number, setNumber] = useState("");
  return (
    <section className="shipment-finder" aria-label="Find a shipment">
      <form
        role="search"
        onSubmit={event => {
          event.preventDefault();
          const wanted = number.trim();
          if (!wanted) return;
          const match = shipments.find(
            s => s.trackingNumber.toLowerCase() === wanted.toLowerCase()
          );
          navigate(
            match
              ? tracking(match)
              : `/supply-chain/shipments?q=${encodeURIComponent(wanted)}`
          );
        }}
      >
        <label htmlFor="find-shipment">Find a shipment</label>
        <div>
          <Search size={18} aria-hidden="true" />
          <input
            id="find-shipment"
            type="search"
            autoComplete="off"
            enterKeyHint="search"
            placeholder="Shipment number"
            value={number}
            onChange={event => setNumber(event.target.value)}
          />
          <Button type="submit">Track</Button>
        </div>
      </form>
      {examples.length > 0 && (
        <p>
          <span>Try a sample:</span>
          {examples.map(s => (
            <Link key={s.id} href={tracking(s)}>
              {s.trackingNumber}
            </Link>
          ))}
        </p>
      )}
    </section>
  );
}
