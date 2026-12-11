import { useState } from "react";
import {
  LayoutDashboard,
  Truck,
  ShoppingBag,
  BarChart3,
  ClipboardCheck,
  MessageSquare,
} from "lucide-react";
import { demoShipments } from "@/lib/demo-data";

const trackingRoute = "#/supply-chain/shipments";
const features = [
  {
    label: "The whole operation at a glance",
    area: "operational overview",
    route: "#/",
    icon: LayoutDashboard,
    description: "Shipments, orders and exceptions together.",
  },
  {
    label: "Eyes on every load",
    area: "shipment tracking",
    route: trackingRoute,
    icon: Truck,
    description: "Dispatches, progress and exceptions.",
  },
  {
    label: "Orders that keep flowing",
    area: "order management",
    route: "#/supply-chain/orders",
    icon: ShoppingBag,
    description: "Fulfilment, purchase orders and receipts.",
  },
  {
    label: "Patterns worth acting on",
    area: "logistics analytics",
    route: "#/insights/analytics",
    icon: BarChart3,
    description: "Activity by status and transport mode.",
  },
  {
    label: "Exceptions, resolved on record",
    area: "exception review",
    route: "#/insights/recommendations",
    icon: ClipboardCheck,
    description: "Assign, resolve and record follow-up.",
  },
  {
    label: "Answers when you need them",
    area: "logistics assistant",
    route: "#/insights/assistant",
    icon: MessageSquare,
    description: "Ask about the shipments you can see.",
  },
];

const shipmentStatuses = Array.from(
  new Set(demoShipments.map(shipment => shipment.status))
).sort();

export default function PublicPreview({
  disabled,
  signIn,
}: {
  disabled: boolean;
  signIn: (destination: string) => void;
}) {
  const [status, setStatus] = useState("");
  const shipments = demoShipments.filter(
    shipment => !status || shipment.status === status
  );
  const trackingDestination = status
    ? trackingRoute + "?" + new URLSearchParams({ status })
    : trackingRoute;

  return (
    <section aria-labelledby="logistics-preview" className="entry-preview glass-panel relative z-10 rounded-xl border">
      <div className="space-y-1">
        <h2 id="logistics-preview" className="text-lg font-semibold">
          Made for freight teams
        </h2>
      </div>
      <figure className="entry-shot">
        <img
          src={`${import.meta.env.BASE_URL}images/preview-overview.webp`}
          width={1120}
          height={700}
          loading="lazy"
          decoding="async"
          alt="The Onesa Logistics overview with sample data: shipment counts, shipments needing attention, pending orders, an activity chart and a map of reported positions."
        />
      </figure>
      <ul className="entry-features">
        {features.map(({ icon: Icon, ...feature }) => (
          <li key={feature.route}>
            <span className="entry-feature-icon" aria-hidden="true">
              <Icon size={20} />
            </span>
            <div>
              <h3>{feature.label}</h3>
              <p>{feature.description}</p>
              <button
                type="button"
                className="entry-feature-link"
                disabled={disabled}
                onClick={() => signIn(feature.route === trackingRoute ? trackingDestination : feature.route)}
              >
                Sign in to open<span className="sr-only"> {feature.area}</span> →
              </button>
            </div>
          </li>
        ))}
      </ul>
      <details className="entry-sample">
        <summary>Explore with sample data</summary>
        <div className="mt-3 space-y-3">
          <p className="text-sm text-muted-foreground">
            Pick a status. It carries over after sign-in.
          </p>
          <label className="flex flex-wrap items-center gap-2 text-sm" htmlFor="preview-status">
            Shipment status
            <select
              id="preview-status"
              className="rounded-md border bg-background p-2"
              value={status}
              onChange={event => setStatus(event.target.value)}
            >
              <option value="">All statuses</option>
              {shipmentStatuses.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
          <p role="status" className="text-sm">{shipments.length} sample shipments</p>
          <div className="overflow-auto" tabIndex={0} role="region" aria-label="Sample shipments">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Sample shipment tracking</caption>
              <thead>
                <tr>
                  <th scope="col" className="p-2">Shipment</th>
                  <th scope="col" className="p-2">Route</th>
                  <th scope="col" className="p-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {shipments.map(shipment => (
                  <tr className="border-t" key={shipment.id}>
                    <th scope="row" className="p-2 font-medium">{shipment.trackingNumber}</th>
                    <td className="p-2">{shipment.origin} → {shipment.destination}</td>
                    <td className="p-2">{shipment.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </details>
    </section>
  );
}
