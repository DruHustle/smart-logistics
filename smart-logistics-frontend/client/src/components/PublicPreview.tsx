import { useState, type Ref } from "react";
import { demoShipments } from "@/lib/demo-data";

const images = `${import.meta.env.BASE_URL}images/`;
const trackingRoute = "#/supply-chain/shipments";
const features = [
  {
    label: "The whole operation at a glance",
    area: "operational overview",
    route: "#/",
    image: "overview",
    alt: "The Onesa Logistics overview with sample data: shipment counts, shipments that need attention and pending orders.",
    description: "Shipments, orders and exceptions together.",
  },
  {
    label: "Eyes on every load",
    area: "shipment tracking",
    route: trackingRoute,
    image: "shipments",
    alt: "The shipment list with sample data: each load with its tracking number, route, arrival time and status.",
    description: "Dispatches, progress and exceptions.",
  },
  {
    label: "Orders that keep flowing",
    area: "order management",
    route: "#/supply-chain/orders",
    image: "orders",
    alt: "The orders page with sample data: how many orders are pending, processing and completed.",
    description: "Fulfilment, purchase orders and receipts.",
  },
  {
    label: "Patterns worth acting on",
    area: "logistics analytics",
    route: "#/insights/analytics",
    image: "analytics",
    alt: "The analytics page with sample data: shipments in scope, deliveries and on-time deliveries above a carrier comparison.",
    description: "Activity by carrier, status and date.",
  },
  {
    label: "Exceptions, resolved on record",
    area: "exception review",
    route: "#/insights/recommendations",
    image: "review",
    alt: "The exception review page with sample data: one exception and one delayed shipment, in the proposed review order.",
    description: "Assign, resolve and record follow-up.",
  },
  {
    label: "Answers when you need them",
    area: "logistics assistant",
    route: "#/insights/assistant",
    image: "assistant",
    alt: "The assistant listing two sample shipments that need attention, with a link to each record.",
    description: "Ask about the shipments you can see.",
  },
];

const shipmentStatuses = Array.from(
  new Set(demoShipments.map(shipment => shipment.status))
).sort();

export default function PublicPreview({
  ref,
  disabled,
  signIn,
}: {
  ref?: Ref<HTMLElement>;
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
    <section
      ref={ref}
      tabIndex={-1}
      aria-labelledby="logistics-preview"
      className="entry-preview"
    >
      <header>
        <h2 id="logistics-preview">Made for freight teams</h2>
        <p>Real screens, filled with sample data.</p>
      </header>
      <ul className="entry-features">
        {features.map(feature => (
          <li key={feature.route}>
            <picture>
              <source
                media="(max-width: 47.99rem)"
                srcSet={`${images}preview-${feature.image}-phone.webp`}
                width={780}
                height={976}
              />
              <img
                src={`${images}preview-${feature.image}.webp`}
                width={1440}
                height={900}
                loading="lazy"
                decoding="async"
                alt={feature.alt}
              />
            </picture>
            <div>
              <h3>{feature.label}</h3>
              <p>{feature.description}</p>
              <button
                type="button"
                disabled={disabled}
                onClick={() =>
                  signIn(
                    feature.route === trackingRoute
                      ? trackingDestination
                      : feature.route
                  )
                }
              >
                Sign in to open<span className="sr-only"> {feature.area}</span>
              </button>
            </div>
          </li>
        ))}
      </ul>
      <div className="entry-more">
        <details>
          <summary>Explore with sample data</summary>
          <p>Pick a status. It carries over after sign-in.</p>
          <label htmlFor="preview-status">
            Shipment status
            <select
              id="preview-status"
              value={status}
              onChange={event => setStatus(event.target.value)}
            >
              <option value="">All statuses</option>
              {shipmentStatuses.map(value => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <p role="status">{shipments.length} sample shipments</p>
          <div
            className="entry-table"
            tabIndex={0}
            role="region"
            aria-label="Sample shipments"
          >
            <table>
              <caption className="sr-only">Sample shipment tracking</caption>
              <thead>
                <tr>
                  <th scope="col">Shipment</th>
                  <th scope="col">Route</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {shipments.map(shipment => (
                  <tr key={shipment.id}>
                    <th scope="row">{shipment.trackingNumber}</th>
                    <td>
                      {shipment.origin} → {shipment.destination}
                    </td>
                    <td>{shipment.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
        <details>
          <summary>How sign-in works</summary>
          <p>
            One Onesa account signs you in to every Onesa product. New accounts
            see live data once an administrator adds them to a workspace.
          </p>
        </details>
      </div>
    </section>
  );
}
