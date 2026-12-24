import React, { useState, useEffect } from "react";
import { View } from "react-native";
import { CreateShipment } from "./CreateShipment";
import { ShipmentStock } from "./ShipmentStock";
import { request } from "./api";
import { dateTime, eventName, sentence } from "./format";
import {
  Action,
  Body,
  Card,
  Entries,
  Heading,
  Loading,
  Row,
  styles,
  useBack,
} from "./ui";

type Listed = { key: string; title: string; note: string };
type Tracking = {
  route: string;
  carrierStatus: string;
  events: { title: string; note?: string }[];
};
export function OperatorRecords({
  open,
  session,
  onStart,
  onError,
}: {
  open: boolean;
  session: string;
  /** Called when work starts, so an old error does not stay on screen. */
  onStart: () => void;
  onError: (e: unknown) => void;
}) {
  const [rows, setRows] = useState<Listed[]>([]),
    [page, setPage] = useState(0);
  const [selected, setSelected] = useState<string | null>(null),
    [tracking, setTracking] = useState<Tracking | null>(null);
  const [loading, setLoading] = useState(false),
    [more, setMore] = useState(false),
    [failed, setFailed] = useState(false),
    [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!open) {
      setSelected(null);
      return;
    }
    let current = true;
    setLoading(true);
    setFailed(false);
    onStart();
    setTracking(null);
    if (!selected) {
      setRows([]);
      setMore(false);
    }
    const load = async () => {
      if (selected) {
        const result = await readDetail(session, selected);
        if (current) setTracking(result);
      } else {
        const data = await readPage(session, page);
        if (current) {
          setRows(data.rows);
          setMore(data.more);
        }
      }
    };
    load()
      .catch(e => {
        if (!current) return;
        setFailed(true);
        onError(e);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [open, session, page, selected, refresh]);
  useBack(open && !!selected, () => setSelected(null));
  if (!open) return null;
  return (
    <View style={styles.section}>
      {selected && (
        <>
          <Action title="Back to list" onPress={() => setSelected(null)} />
          <Heading level={2}>
            {rows.find(x => x.key === selected)?.title ??
              "Shipment " + selected}
          </Heading>
        </>
      )}
      {loading ? (
        <Loading label="Loading shipments" />
      ) : selected ? (
        <>
          {tracking && (
            <Card>
              <Heading level={3}>{tracking.route}</Heading>
              <Body muted>Last carrier status: {tracking.carrierStatus}</Body>
            </Card>
          )}
          <ShipmentStock shipment={selected} session={session} />
          {tracking && (
            <Card>
              <Heading level={3}>Tracking events</Heading>
              {tracking.events.length ? (
                <Entries items={tracking.events} />
              ) : (
                <Body muted>No tracking events recorded.</Body>
              )}
            </Card>
          )}
        </>
      ) : (
        <>
          <CreateShipment
            session={session}
            onCreated={id => {
              setSelected(id);
              setRefresh(n => n + 1);
            }}
          />
          <View style={styles.group}>
            {rows.map(r => (
              <Row
                key={r.key}
                title={r.title}
                note={r.note}
                onPress={() => setSelected(r.key)}
              />
            ))}
            {!rows.length && !failed && (
              <Body muted>No shipments in this workspace.</Body>
            )}
            {page > 0 && (
              <Action title="Previous page" onPress={() => setPage(page - 1)} />
            )}
            {more && (
              <Action title="Next page" onPress={() => setPage(page + 1)} />
            )}
          </View>
        </>
      )}
      <Action
        kind="quiet"
        title="Refresh shipments"
        disabled={loading}
        onPress={() => setRefresh(x => x + 1)}
      />
    </View>
  );
}

type Shipment = {
  id: number;
  trackingNumber: string;
  origin: string;
  destination: string;
  status: string;
};
async function readPage(session: string, page: number) {
  const data = await request(
    session,
    "/api/operations/shipments?limit=25&offset=" + page * 25
  );
  return {
    rows: data.items.map((s: Shipment) => ({
      key: String(s.id),
      title: s.trackingNumber,
      note:
        s.origin + " → " + s.destination + "\nTracking: " + sentence(s.status),
    })),
    more: (page + 1) * 25 < data.total,
  };
}
async function readDetail(session: string, key: string): Promise<Tracking> {
  const [s, history] = await Promise.all([
    request(session, "/api/operations/shipments/" + key),
    request(session, "/api/operations/shipments/" + key + "/events?limit=100"),
  ]);
  const events = history.items.map(
    (e: {
      eventType: string;
      occurredAt: string;
      provider: string;
      source?: string;
      position?: { lat: number; lng: number };
    }) => ({
      title: eventName(e.eventType),
      note: [
        dateTime(e.occurredAt),
        [e.provider, e.source].filter(Boolean).join(" / "),
        e.position && e.position.lat + ", " + e.position.lng,
      ]
        .filter(Boolean)
        .join(" · "),
    })
  );
  return {
    route: s.origin + " → " + s.destination,
    carrierStatus: s.carrierStatus
      ? sentence(s.carrierStatus)
      : "No carrier update recorded",
    events,
  };
}
