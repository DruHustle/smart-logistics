import { lazy, Suspense, useEffect, useState } from "react";
import { ShipmentStock } from "@/components/ShipmentStock";
import { ShipmentDriver } from "@/components/ShipmentDriver";
import { ShipmentQuotes } from "@/components/ShipmentQuotes";
import { useAuth } from "@/contexts/AuthContext";
import { Link } from "wouter";
import { ReadError, readSource, useData } from "@/contexts/DataContext";
import { demoEvents } from "@/lib/demo-data";
import { AccountNeeded } from "@/components/DemoAccess";
import {
  normalizeShipment,
  normalizeOrder,
  Shipment,
  OperationalOrder,
  TrackingEvent,
  eventLabel,
  lateBy,
  DEMO_AS_OF,
  formatTime,
  sourceLabel,
} from "@/lib/workspace";
import {
  PageHeader,
  Panel,
  SourceNote,
  StatusBadge,
  EmptyState,
  Freshness,
} from "@/components/Workspace";
import { Button } from "@/components/ui/button";
import { useHashQuery } from "@/lib/hash-location";
const ShipmentChronology = lazy(
  () => import("@/components/ShipmentChronology")
);
/** The history of a sample shipment; one added in the demo has just begun. */
const sampleEvents = (shipment: Shipment): TrackingEvent[] =>
  shipment.provider === "workspace-operator" && shipment.createdAt
    ? [
        {
          id: `${shipment.id}-1`,
          provider: shipment.provider,
          eventType: "shipment.created",
          occurredAt: shipment.createdAt,
          receivedAt: shipment.createdAt,
        },
      ]
    : demoEvents(shipment.id);
interface Props {
  kind: "shipments" | "orders";
  id: string;
  tracking?: boolean;
}
export default function RecordDetail(props: Props) {
  const { mode } = useData();
  return (
    <Detail
      key={`${mode}:${props.kind}:${props.id}:${props.tracking}`}
      {...props}
    />
  );
}
function Detail({ kind, id, tracking = false }: Props) {
  const { mode, shipments, orders, openDemo } = useData();
  // Sample records come from the loaded list, so ones added in the demo open too.
  const sample =
    mode === "demo" ? (kind === "shipments" ? shipments : orders) : null;
  const { user } = useAuth();
  const [record, setRecord] = useState<Shipment | OperationalOrder | null>(
    null
  );
  const [events, setEvents] = useState<TrackingEvent[]>([]);
  const [error, setError] = useState<ReadError | Error | null>(null);
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const [eventPage, setEventPage] = useState(0);
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [quotesOpen, setQuotesOpen] = useState(false);
  const query = useHashQuery();
  const returnTo = query.get("return");
  const back =
    returnTo &&
    (returnTo === `/supply-chain/${kind}` ||
      returnTo.startsWith(`/supply-chain/${kind}?`) ||
      returnTo === "/" ||
      returnTo.startsWith("/?"))
      ? returnTo
      : `/supply-chain/${kind}`;
  useEffect(() => {
    const c = new AbortController();
    let disposed = false;
    const timeout = setTimeout(() => c.abort(), 10000);
    setLoading(true);
    setError(null);
    const load = async () => {
      try {
        if (sample) {
          if (sample.status === "loading") return;
          if (sample.status === "unavailable") throw new Error(sample.error);
          const found = sample.items.find(s => s.id === id);
          if (!found) throw new ReadError(404, "Record not found.");
          setRecord(found);
          setEvents(
            tracking && "trackingNumber" in found ? sampleEvents(found) : []
          );
        } else {
          const data = await readSource(
            `/api/operations/${kind}/${encodeURIComponent(id)}`,
            c.signal
          );
          if (disposed) return;
          setRecord(
            kind === "shipments"
              ? normalizeShipment(data)
              : normalizeOrder(data)
          );
          if (tracking) {
            const result = await readSource(
              `/api/operations/shipments/${encodeURIComponent(id)}/events?limit=50&offset=${eventPage * 50}`,
              c.signal
            );
            if (!disposed) setEvents(result.items);
          }
        }
      } catch (e) {
        if (!disposed)
          setError(e instanceof Error ? e : new Error("Source unavailable."));
      } finally {
        clearTimeout(timeout);
        if (!disposed && sample?.status !== "loading") setLoading(false);
      }
    };
    void load();
    return () => {
      disposed = true;
      clearTimeout(timeout);
      c.abort();
    };
  }, [id, kind, sample, tracking, retry, eventPage]);
  const isShipment = record && "trackingNumber" in record;
  const shipment = isShipment ? (record as Shipment) : null;
  const late =
    shipment && lateBy(shipment, mode === "demo" ? DEMO_AS_OF : Date.now());
  const order = record && !isShipment ? (record as OperationalOrder) : null;
  const base = `/supply-chain/${kind}/${encodeURIComponent(id)}`;
  const suffix = returnTo ? "?return=" + encodeURIComponent(back) : "";
  return (
    <>
      <Link className="record-link text-xs" href={back}>
        ←{" "}
        {/^\/(\?|$)/.test(back)
          ? "Back to overview"
          : `Return to filtered ${kind}`}
      </Link>
      <PageHeader
        eyebrow={kind === "shipments" ? "Shipment" : "Order"}
        title={
          shipment?.trackingNumber ?? order?.orderNumber ?? "Record detail"
        }
        titleAddon={record ? <StatusBadge value={record.status} /> : undefined}
        description={
          shipment
            ? `${shipment.origin} → ${shipment.destination}${shipment.estimatedArrival ? " · Due " + formatTime(shipment.estimatedArrival) : ""}${late ? " · " + late : ""}`
            : kind === "shipments"
              ? "Shipment details, tracking history and next steps."
              : "Order details, status and next steps."
        }
      />
      <SourceNote />
      {kind === "shipments" && (
        <nav className="detail-tabs" aria-label="Shipment sections">
          <Link
            href={base + suffix}
            aria-current={!tracking ? "page" : undefined}
          >
            Overview
          </Link>
          <Link
            href={base + "/tracking" + suffix}
            aria-current={tracking ? "page" : undefined}
          >
            Tracking
          </Link>
        </nav>
      )}
      {loading ? (
        <Panel>
          <p role="status">
            Loading record{tracking ? " and tracking events" : ""}…
          </p>
        </Panel>
      ) : error ? (
        <Panel>
          <EmptyState
            title={
              error instanceof ReadError && error.status === 403
                ? "Access denied"
                : error instanceof ReadError && error.status === 404
                  ? "Record not found"
                  : "Couldn't load this record"
            }
            description={
              error instanceof ReadError && error.status === 404
                ? "Check the link, or go back to the list to find it."
                : error.message
            }
            action={
              <Button variant="outline" onClick={() => setRetry(v => v + 1)}>
                Try again
              </Button>
            }
          />
        </Panel>
      ) : (
        record && (
          <>
            {tracking ? (
              <Panel
                title="Tracking events"
                description="Each update shows when the carrier observed it and when we received it."
              >
                {events.length > 0 && (
                  <Suspense
                    fallback={<p role="status">Loading event chronology…</p>}
                  >
                    <ShipmentChronology events={events} href={base + suffix} />
                  </Suspense>
                )}
                {events.length ? (
                  events.map(e => (
                    <article className="event-row" key={e.id}>
                      <h3>{eventLabel(e.eventType)}</h3>
                      <p>Provider: {sourceLabel(e.provider)}</p>
                      <p>Occurred: {formatTime(e.occurredAt)}</p>
                      <p>Received: {formatTime(e.receivedAt)}</p>
                      <p>
                        Source:{" "}
                        {mode === "demo"
                          ? "Sample event"
                          : (e.source ?? "Carrier event record")}{" "}
                        · Event #{e.id}
                      </p>
                    </article>
                  ))
                ) : (
                  <EmptyState
                    title="No tracking events in this page"
                    description="No carrier updates have been received for this shipment yet. Updates appear here once a connected carrier reports on its tracking reference."
                  />
                )}
                {mode === "live" && (
                  <div className="pagination">
                    <Button
                      variant="outline"
                      disabled={eventPage === 0}
                      onClick={() => setEventPage(v => v - 1)}
                    >
                      Previous events
                    </Button>
                    <span>Page {eventPage + 1}</span>
                    <Button
                      variant="outline"
                      disabled={events.length < 50}
                      onClick={() => setEventPage(v => v + 1)}
                    >
                      Older events
                    </Button>
                  </div>
                )}
              </Panel>
            ) : (
              <Panel title="Overview">
                <dl className="detail-grid">
                  <div>
                    <dt>
                      {shipment && mode === "live"
                        ? "Last carrier status"
                        : "Status"}
                    </dt>
                    <dd>
                      {shipment &&
                      mode === "live" &&
                      !shipment.carrierStatus ? (
                        "No carrier update recorded"
                      ) : (
                        <StatusBadge
                          value={
                            shipment && mode === "live"
                              ? shipment.carrierStatus!
                              : record.status
                          }
                        />
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Created</dt>
                    <dd>{formatTime(record.createdAt)}</dd>
                  </div>
                  {shipment && (
                    <>
                      <div>
                        <dt>Origin</dt>
                        <dd>{shipment.origin}</dd>
                      </div>
                      <div>
                        <dt>Destination</dt>
                        <dd>{shipment.destination}</dd>
                      </div>
                      <div>
                        <dt>Carrier / transport mode</dt>
                        <dd>
                          {shipment.carrier} / {shipment.transportMode}
                        </dd>
                      </div>
                      <div>
                        <dt>Estimated arrival</dt>
                        <dd>{formatTime(shipment.estimatedArrival)}</dd>
                      </div>
                      <div>
                        <dt>Actual arrival</dt>
                        <dd>{formatTime(shipment.actualArrival)}</dd>
                      </div>
                      <div>
                        <dt>Latest tracking update</dt>
                        <dd>
                          {sourceLabel(shipment.provider) ?? "Source not recorded"}
                          <Freshness shipment={shipment} />
                          Received {formatTime(shipment.receivedAt)}
                        </dd>
                      </div>
                      <div>
                        <dt>Last reported position</dt>
                        <dd>
                          {shipment.latitude !== null &&
                          shipment.longitude !== null
                            ? `${shipment.latitude}, ${shipment.longitude}`
                            : "Not reported"}
                        </dd>
                      </div>
                    </>
                  )}
                  {order && (
                    <>
                      <div>
                        <dt>Customer ID</dt>
                        <dd>{order.customerId ?? "Not supplied"}</dd>
                      </div>
                      <div>
                        <dt>Amount</dt>
                        <dd>
                          {order.totalAmount ?? "Not supplied"} ·{" "}
                          {order.currency ?? "Currency unknown"}
                        </dd>
                      </div>
                      <div>
                        <dt>Record ID</dt>
                        <dd>#{order.id}</dd>
                      </div>
                    </>
                  )}
                </dl>
              </Panel>
            )}
            {kind === "shipments" && !tracking && mode === "live" &&
              (user?.role === "admin" || user?.role === "engineer") && (
                <section className="shipment-actions" aria-labelledby="shipment-actions-title">
                  <h2 id="shipment-actions-title">Plan and dispatch</h2>
                  <details className="action-disclosure"
                    onToggle={event => setQuotesOpen(event.currentTarget.open)}>
                    <summary>Shipping quotes</summary>
                    {quotesOpen && <ShipmentQuotes shipment={id} />}
                  </details>
                  <details className="action-disclosure"
                    onToggle={event => setDispatchOpen(event.currentTarget.open)}>
                    <summary>Driver assignment</summary>
                    {dispatchOpen && <ShipmentDriver shipment={id} />}
                  </details>
                </section>
              )}
            {kind === "shipments" && mode === "live" && (
              <ShipmentStock shipment={id} />
            )}
            {kind === "shipments" && openDemo && !tracking && (
              <Panel title="Plan and dispatch">
                <AccountNeeded>
                  Quotes, drivers and warehouse stock work with your own
                  records, so they need an account.
                </AccountNeeded>
              </Panel>
            )}
            <Panel title="Related records">
              <p className="muted text-sm">
                {shipment
                  ? "No order or document is linked to this shipment yet."
                  : "No line items, supplier or linked shipments are recorded for this order."}
              </p>
              <Link
                className="record-link inline-block mt-3 text-sm"
                href={`/insights/assistant?item=${encodeURIComponent((shipment ? "shipment:" : "order:") + id)}&q=${encodeURIComponent("Look up " + (shipment?.trackingNumber ?? order?.orderNumber))}`}
              >
                Ask Assistant about this record ↗
              </Link>
            </Panel>
          </>
        )
      )}
    </>
  );
}
