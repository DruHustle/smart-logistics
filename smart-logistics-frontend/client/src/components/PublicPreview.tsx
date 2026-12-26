import { demoBase } from "@/lib/open-demo";

const images = `${import.meta.env.BASE_URL}images/`;
const features = [
  {
    label: "The whole operation at a glance",
    area: "operational overview",
    route: "",
    image: "overview",
    alt: "The Onesa Logistics overview with sample data: shipment counts, shipments that need attention and pending orders.",
    description: "Shipments, orders and exceptions together.",
  },
  {
    label: "Eyes on every load",
    area: "shipment tracking",
    route: "/supply-chain/shipments",
    image: "shipments",
    alt: "The shipment list with sample data: each load with its tracking number, route, arrival time and status.",
    description: "Dispatches, progress and exceptions.",
  },
  {
    label: "Orders that keep flowing",
    area: "order management",
    route: "/supply-chain/orders",
    image: "orders",
    alt: "The orders page with sample data: how many orders are pending, processing and completed.",
    description: "Fulfilment, purchase orders and receipts.",
  },
  {
    label: "Patterns worth acting on",
    area: "logistics analytics",
    route: "/insights/analytics",
    image: "analytics",
    alt: "The analytics page with sample data: shipments in scope, deliveries and on-time deliveries above a carrier comparison.",
    description: "Activity by carrier, status and date.",
  },
  {
    label: "Exceptions, resolved on record",
    area: "exception review",
    route: "/insights/recommendations",
    image: "review",
    alt: "The exception review page with sample data: one exception and two delayed shipments, in the proposed review order.",
    description: "Assign, resolve and record follow-up.",
  },
  {
    label: "Answers when you need them",
    area: "logistics assistant",
    route: "/insights/assistant",
    image: "assistant",
    alt: "The assistant listing three sample shipments that need attention, with a link to each record.",
    description: "Ask about any shipment you can see.",
  },
];

export default function PublicPreview() {
  return (
    <section aria-labelledby="logistics-preview" className="entry-preview">
      <header>
        <h2 id="logistics-preview">Made for freight teams</h2>
        <p>Open any screen with sample data. No account needed.</p>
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
              <a href={`#${demoBase}${feature.route}`}>
                Open in the demo
                <span className="sr-only"> ({feature.area})</span>
              </a>
            </div>
          </li>
        ))}
      </ul>
      <div className="entry-more">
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
