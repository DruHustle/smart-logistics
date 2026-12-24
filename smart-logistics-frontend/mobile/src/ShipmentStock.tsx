import { useState, useEffect, useRef } from "react";
import { View } from "react-native";
import { randomUUID } from "expo-crypto";
import { request } from "./api";
import { dateTime, sentence, units } from "./format";
import {
  Action,
  Body,
  Card,
  Entries,
  Field,
  Heading,
  Loading,
  Row,
  styles,
} from "./ui";

type Stock = {
  id: string;
  product: string;
  warehouse: string;
  available: number;
};
type Allocation = {
  id: string;
  inventoryId: string;
  quantity: number;
  state: string;
};
type Snapshot = {
  operationalStatus: string;
  stock: Stock[];
  allocations: Allocation[];
  hasMore: boolean;
  events: {
    action: string;
    actor: string;
    observation: string;
    recordedAt: string;
  }[];
};
type Form = {
  action: string;
  inventoryId: string;
  quantity: number;
  observation: string;
};
export function ShipmentStock({
  shipment,
  session,
}: {
  shipment: string;
  session: string;
}) {
  const [operationalStatus, setOperationalStatus] = useState("Loading");
  const [open, setOpen] = useState(false),
    [page, setPage] = useState(0),
    [data, setData] = useState<Snapshot | null>(null),
    [failed, setFailed] = useState(false),
    [refresh, setRefresh] = useState(0);
  const [stock, setStock] = useState(""),
    [quantity, setQuantity] = useState(""),
    [action, setAction] = useState("reserve"),
    [note, setNote] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const inflight = useRef(false),
    intent = useRef<{ fingerprint: string; key: string } | null>(null);
  const path = "/supply-chain/api/v1/shipment-stock/" + shipment;
  useEffect(() => {
    let current = true;
    setOperationalStatus("Loading");
    request(session, path + "/status")
      .then((result: { operationalStatus: string }) => {
        if (current) setOperationalStatus(result.operationalStatus);
      })
      .catch(() => {
        if (current) setOperationalStatus("Unavailable");
      });
    return () => {
      current = false;
    };
  }, [path, refresh, session]);
  useEffect(() => {
    if (!open) return;
    let current = true;
    setData(null);
    setFailed(false);
    request(session, path + "?offset=" + page * 50)
      .then((result: Snapshot) => {
        if (current) {
          setData(result);
          setOperationalStatus(result.operationalStatus);
        }
      })
      .catch((error: Error) => {
        if (!current) return;
        setFailed(true);
        setMessage(error.message);
      });
    return () => {
      current = false;
    };
  }, [open, page, refresh, shipment, session]);
  // Stock outside the loaded page keeps its reference so it can still be found.
  const itemName = (id: string) => {
    const item = data?.stock.find(s => s.id === id);
    return item ? item.product + ", " + item.warehouse : id;
  };
  function choose(id: string, next: string, count = "") {
    setStock(id);
    setAction(next);
    setQuantity(count);
    setMessage("");
  }
  async function submit() {
    if (inflight.current) return;
    if (
      !stock ||
      !note.trim() ||
      !/^([1-9]\d*)$/.test(quantity) ||
      !Number.isSafeInteger(Number(quantity))
    ) {
      setMessage(
        "Choose stock and enter a whole quantity and an observed handover or delivery reference."
      );
      return;
    }
    const body: Form = {
      action,
      inventoryId: stock,
      quantity: Number(quantity),
      observation: note.trim(),
    };
    const fingerprint = JSON.stringify([shipment, body]);
    if (intent.current?.fingerprint !== fingerprint)
      intent.current = { fingerprint, key: randomUUID() };
    inflight.current = true;
    setBusy(true);
    try {
      const result = await request(session, path, body, intent.current.key);
      setMessage(
        "Saved " + result.action + " for allocation " + result.allocationId
      );
      setStock("");
      setNote("");
      setQuantity("");
      intent.current = null;
      setRefresh(n => n + 1);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Movement could not be confirmed."
      );
    } finally {
      inflight.current = false;
      setBusy(false);
    }
  }

  return (
    <Card>
      <Heading level={3}>Warehouse stock</Heading>
      <Body muted live>
        Operational fulfillment: {sentence(operationalStatus)}
      </Body>
      {!open ? (
        <Action
          title="Shipment stock and handover"
          onPress={() => setOpen(true)}
        />
      ) : (
        <View style={styles.section}>
          {!data && !failed && <Loading label="Loading warehouse stock" />}
          {data && (
            <View style={styles.group}>
              <Body muted>
                {data.stock.length
                  ? "Choose warehouse stock to reserve for this shipment."
                  : "No warehouse stock is available to reserve."}
              </Body>
              {data.stock.map(s => (
                <Row
                  key={s.id}
                  title={s.product}
                  note={s.warehouse + " · " + s.available + " available"}
                  selected={stock === s.id && action === "reserve"}
                  onPress={() => choose(s.id, "reserve")}
                />
              ))}
              {page > 0 && (
                <Action
                  title="Previous warehouse stock"
                  onPress={() => setPage(page - 1)}
                />
              )}
              {data.hasMore && (
                <Action
                  title="More warehouse stock"
                  onPress={() => setPage(page + 1)}
                />
              )}
            </View>
          )}
          {data?.allocations.map(a => (
            <View key={a.id} style={styles.group}>
              <Body>
                {itemName(a.inventoryId)} · {units(a.quantity)} ·{" "}
                {sentence(a.state)}
              </Body>
              {(a.state === "reserved"
                ? ["dispatch", "release"]
                : a.state === "dispatched"
                  ? ["deliver"]
                  : []
              ).map(next => (
                <Action
                  key={next}
                  title={sentence(next) + " " + units(a.quantity)}
                  onPress={() =>
                    choose(a.inventoryId, next, String(a.quantity))
                  }
                />
              ))}
            </View>
          ))}
          {!!stock && (
            <View style={styles.group}>
              <Heading level={3}>
                {sentence(action)} · {itemName(stock)}
              </Heading>
              <Field
                label="Movement quantity"
                keyboardType="number-pad"
                editable={action === "reserve"}
                value={quantity}
                onChangeText={setQuantity}
              />
              <Field
                label="Observed handover or delivery proof reference"
                maxLength={600}
                value={note}
                onChangeText={setNote}
              />
              <Action
                kind="primary"
                title={"Confirm " + action}
                disabled={busy}
                onPress={() => void submit()}
              />
            </View>
          )}
          {!!message && <Body live>{message}</Body>}
          {!!data?.events.length && (
            <View>
              <Heading level={3}>Stock history</Heading>
              <Entries
                items={data.events.map(e => ({
                  title: sentence(e.action) + " · " + e.actor,
                  note: dateTime(e.recordedAt) + " · " + e.observation,
                }))}
              />
            </View>
          )}
          <Action
            title="Reload shipment stock"
            disabled={busy}
            onPress={() => {
              setMessage("");
              setRefresh(n => n + 1);
            }}
          />
          <Action
            kind="quiet"
            title="Close shipment stock"
            onPress={() => setOpen(false)}
          />
        </View>
      )}
    </Card>
  );
}
