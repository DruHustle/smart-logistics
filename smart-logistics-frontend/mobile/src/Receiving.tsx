import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import * as SecureStore from "expo-secure-store";
import { randomUUID } from "expo-crypto";
import { request } from "./api";
import { dateTime, sentence, units } from "./format";
import {
  purchaseOrders,
  prepareReceipt,
  postReceipt,
  type OrderLine,
  type Receipt,
} from "./receipt";
import {
  Action,
  Body,
  Card,
  Field,
  Heading,
  Loading,
  Row,
  styles,
  useBack,
} from "./ui";

type Choice = { id: string; name: string };
type Order = { id: string; orderNumber: string; status: string };
export function Receiving({
  open,
  session,
  onStart,
  onError,
}: {
  open: boolean;
  session: string;
  /** Called when work starts, so an old error does not stay on screen. */
  onStart: () => void;
  onError: (error: unknown) => void;
}) {
  const [page, setPage] = useState(0),
    [warehousePage, setWarehousePage] = useState(0);
  const [orders, setOrders] = useState<Order[]>([]),
    [total, setTotal] = useState(0),
    [warehouses, setWarehouses] = useState<Choice[]>([]),
    [warehouseTotal, setWarehouseTotal] = useState(0);
  const [order, setOrder] = useState<Order | null>(null),
    [lines, setLines] = useState<OrderLine[]>([]),
    [line, setLine] = useState<OrderLine | null>(null),
    [warehouse, setWarehouse] = useState<Choice | null>(null);
  const [quantity, setQuantity] = useState(""),
    [note, setNote] = useState(""),
    [notice, setNotice] = useState(""),
    [storageKey, setStorageKey] = useState("");
  const [pending, setPending] = useState<Receipt | null>(null),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(false),
    [failed, setFailed] = useState(false),
    [refresh, setRefresh] = useState(0);
  const sending = useRef(false);
  useEffect(() => {
    if (!open) return;
    let current = true;
    setLoading(true);
    setFailed(false);
    onStart();
    setStorageKey("");
    const load = async () => {
      const scope = await request(session, "/api/auth/session");
      if (
        !["admin", "engineer"].includes(scope.role) ||
        !scope.workspaceId ||
        !scope.id
      )
        throw Error("Your current workspace role cannot receive stock.");
      const store = "receipt." + scope.workspaceId + "." + scope.id;
      const value = await SecureStore.getItemAsync(store);
      if (!current) return;
      setStorageKey(store);
      setPending(value ? JSON.parse(value) : null);
      if (value) return;
      if (order) {
        const [l, w] = await Promise.all([
          request(session, purchaseOrders + "/" + order.id + "/items"),
          request(
            session,
            purchaseOrders +
              "/warehouses?paged=true&offset=" +
              warehousePage * 100
          ),
        ]);
        if (current) {
          setLines(l);
          setWarehouses(w.items);
          setWarehouseTotal(w.total);
        }
      } else {
        const o = await request(
          session,
          purchaseOrders + "?offset=" + page * 50
        );
        if (current) {
          setOrders(o.items);
          setTotal(o.total);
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
  }, [open, session, order, page, warehousePage, refresh]);
  useBack(open && !!order && !busy, () => setOrder(null));
  async function transmit() {
    if (!storageKey || sending.current) return;
    sending.current = true;
    setBusy(true);
    onStart();
    try {
      const saved =
        pending ??
        (order && line && warehouse
          ? prepareReceipt(
              order.id,
              line,
              warehouse.id,
              quantity,
              note,
              randomUUID(),
              new Date().toISOString()
            )
          : null);
      if (!saved)
        throw Error("Select an order line and a receiving warehouse.");
      if (!pending) {
        await SecureStore.setItemAsync(storageKey, JSON.stringify(saved));
        setPending(saved);
      }
      const id = await postReceipt(saved, (path, body, key) =>
        request(session, path, body, key)
      );
      await SecureStore.deleteItemAsync(storageKey);
      setPending(null);
      setLine(null);
      setOrder(null);
      setWarehouse(null);
      setNote("");
      setQuantity("");
      setNotice("Warehouse receipt " + id + " recorded.");
      setRefresh(n => n + 1);
    } catch (e) {
      onError(e);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  if (!open) return null;
  const outstanding = lines.filter(l => l.quantity > l.receivedQuantity);
  return (
    <View style={styles.section}>
      {!!notice && <Body live>{notice}</Body>}
      {loading ? (
        <Loading label="Loading purchase orders" />
      ) : pending ? (
        <Card>
          <Heading level={2}>Saved receipt</Heading>
          <Body>
            {units(pending.body.items[0]?.quantity ?? 0)} observed on{" "}
            {dateTime(pending.body.receivedAt)}. This receipt is saved on this
            device until the warehouse service confirms it.
          </Body>
          <Body muted>{pending.body.note}</Body>
          <Body muted>Order reference: {pending.orderId}</Body>
          <Action
            kind="primary"
            title="Retry saved receipt"
            disabled={busy}
            onPress={() => void transmit()}
          />
        </Card>
      ) : failed ? (
        <Action title="Try again" onPress={() => setRefresh(n => n + 1)} />
      ) : (
        !!storageKey &&
        (!order ? (
          <View style={styles.group}>
            {orders.length > 0 && (
              <Body muted>Choose the purchase order you are receiving.</Body>
            )}
            {orders.map(o => (
              <Row
                key={o.id}
                title={o.orderNumber}
                status={sentence(o.status)}
                onPress={() => {
                  setOrder(o);
                  setLine(null);
                  setWarehouse(null);
                  setNote("");
                  setQuantity("");
                  setNotice("");
                  setWarehousePage(0);
                }}
              />
            ))}
            {orders.length === 0 && (
              <Body muted>No purchase orders in this workspace.</Body>
            )}
            {page > 0 && (
              <Action
                title="Previous orders"
                onPress={() => setPage(page - 1)}
              />
            )}
            {(page + 1) * 50 < total && (
              <Action title="More orders" onPress={() => setPage(page + 1)} />
            )}
          </View>
        ) : (
          <View style={styles.section}>
            <Action
              title="Back to orders"
              disabled={busy}
              onPress={() => setOrder(null)}
            />
            <Heading level={2}>{order.orderNumber}</Heading>
            <View style={styles.group}>
              {outstanding.length > 0 && (
                <Body muted>Choose the item that arrived.</Body>
              )}
              {outstanding.map(l => (
                <Row
                  key={l.id}
                  title={l.productId}
                  note={units(l.quantity - l.receivedQuantity) + " outstanding"}
                  selected={line?.id === l.id}
                  onPress={() => {
                    setLine(l);
                    setQuantity("");
                  }}
                />
              ))}
              {outstanding.length === 0 && (
                <Body muted>No outstanding items.</Body>
              )}
            </View>
            {line && (
              <>
                <View style={styles.group}>
                  <Heading level={3}>Receiving warehouse</Heading>
                  {warehouses.map(w => (
                    <Row
                      key={w.id}
                      title={w.name}
                      selected={warehouse?.id === w.id}
                      onPress={() => setWarehouse(w)}
                    />
                  ))}
                  {warehouses.length === 0 && (
                    <Body muted>No warehouses in this workspace.</Body>
                  )}
                  {warehousePage > 0 && (
                    <Action
                      title="Previous warehouses"
                      onPress={() => setWarehousePage(warehousePage - 1)}
                    />
                  )}
                  {(warehousePage + 1) * 100 < warehouseTotal && (
                    <Action
                      title="More warehouses"
                      onPress={() => setWarehousePage(warehousePage + 1)}
                    />
                  )}
                </View>
                <Field
                  label="Observed quantity"
                  keyboardType="number-pad"
                  value={quantity}
                  onChangeText={setQuantity}
                />
                <Field
                  label="Receiving note"
                  value={note}
                  maxLength={300}
                  onChangeText={setNote}
                />
                <Action
                  kind="primary"
                  title="Record observed receipt now"
                  disabled={busy || !warehouse || !quantity || !note.trim()}
                  onPress={() => void transmit()}
                />
              </>
            )}
          </View>
        ))
      )}
    </View>
  );
}
