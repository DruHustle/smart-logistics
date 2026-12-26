import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Search } from "lucide-react";
import { Button } from "./ui/button";
import type { Shipment } from "@/lib/workspace";

/**
 * Straight to one shipment by its number. Anything else searches the list,
 * including a number that two sources use, so the choice stays with the reader.
 */
export function ShipmentFinder({
  shipments,
  tracking,
  examples = [],
}: {
  shipments: Shipment[];
  /** The address of a shipment's tracking page. */
  tracking: (id: string) => string;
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
          const matches = shipments.filter(
            s => s.trackingNumber.toLowerCase() === wanted.toLowerCase()
          );
          navigate(
            matches.length === 1
              ? tracking(matches[0].id)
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
          <Button type="submit" disabled={!number.trim()}>
            Track
          </Button>
        </div>
      </form>
      {examples.length > 0 && (
        <p>
          <span>Try a sample:</span>
          {examples.map(s => (
            <Link key={s.id} href={tracking(s.id)}>
              {s.trackingNumber}
            </Link>
          ))}
        </p>
      )}
    </section>
  );
}
