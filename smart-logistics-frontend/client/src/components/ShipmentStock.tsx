import { Button } from "@/components/ui/button";
import { useState, useEffect, useRef } from "react";
import { requestJSON } from "@/lib/requests";
import { formatTime } from "@/lib/workspace";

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
export function ShipmentStock({ shipment }: { shipment: string }) {
  const [operationalStatus, setOperationalStatus] = useState("Loading");
  const [open, setOpen] = useState(false),
    [page, setPage] = useState(0),
    [data, setData] = useState<Snapshot | null>(null),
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
    requestJSON(path + "/status")
      .then((result: { operationalStatus: string }) => {
        if (current) setOperationalStatus(result.operationalStatus);
      })
      .catch(() => {
        if (current) setOperationalStatus("Unavailable");
      });
    return () => {
      current = false;
    };
  }, [path, refresh]);
  useEffect(() => {
    if (!open) return;
    let current = true;
    setData(null);
    requestJSON(path + "?offset=" + page * 50)
      .then((result: Snapshot) => {
        if (current) {
          setData(result);
          setOperationalStatus(result.operationalStatus);
        }
      })
      .catch((error: Error) => {
        if (current) setMessage(error.message);
      });
    return () => {
      current = false;
    };
  }, [open, page, refresh, shipment, path]);
  const units = (count: number) => `${count} ${count === 1 ? "unit" : "units"}`;
  // Stock outside the loaded page keeps its reference so it can still be found.
  const itemName = (id: string) => {
    const item = data?.stock.find(s => s.id === id);
    return item ? `${item.product}, ${item.warehouse}` : id;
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
      intent.current = { fingerprint, key: crypto.randomUUID() };
    inflight.current = true;
    setBusy(true);
    try {
      const result = await requestJSON(path, "POST", body, intent.current.key);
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
    <section aria-label="Shipment stock movements" className="panel stock-panel">
      <div className="panel-header">
        <div>
          <h2>Warehouse stock</h2>
          <p className="muted text-sm" aria-live="polite">
            Operational fulfillment: {operationalStatus}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Close shipment stock" : "Shipment stock and handover"}
        </Button>
      </div>
      {open && (
        <div className="panel-body stock-body">
          <h3>Shipment stock movements</h3>
          {!!data?.stock.length && (
            <div className="stock-group">
              <p className="muted text-sm">Choose warehouse stock to reserve for this shipment.</p>
              <div className="stock-choices">
                {data.stock.map(s => (
                  <Button
                    key={s.id}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => choose(s.id, "reserve")}
                  >
                    {s.product} · {s.warehouse} · {s.available} available
                  </Button>
                ))}
              </div>
            </div>
          )}
          {(page > 0 || data?.hasMore) && (
            <div className="flex flex-wrap gap-2">
              {page > 0 && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setPage(page - 1)}>
                  Previous warehouse stock
                </Button>
              )}
              {data?.hasMore && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setPage(page + 1)}>
                  More warehouse stock
                </Button>
              )}
            </div>
          )}
          {!!data?.allocations.length && (
            <ul className="stock-allocations">
              {data.allocations.map(a => (
                <li key={a.id}>
                  <p>
                    {itemName(a.inventoryId)} · {units(a.quantity)} ·{" "}
                    <span className="sentence">{a.state}</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(a.state === "reserved"
                      ? ["dispatch", "release"]
                      : a.state === "dispatched"
                        ? ["deliver"]
                        : []
                    ).map(next => (
                      <Button
                        key={next}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          choose(a.inventoryId, next, String(a.quantity))
                        }
                      >
                        <span className="sentence">
                          {next} {units(a.quantity)}
                        </span>
                      </Button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {!!stock && (
            <div className="stock-form">
              <p className="font-semibold">
                <span className="sentence">{action}</span> · {itemName(stock)}
              </p>
              <label className="field">
                Movement quantity
                <input
                  type="number"
                  min="1"
                  step="1"
                  readOnly={action !== "reserve"}
                  value={quantity}
                  onChange={e => setQuantity(e.target.value)}
                />
              </label>
              <label className="field">
                Observed handover or delivery proof reference
                <input
                  value={note}
                  maxLength={600}
                  onChange={e => setNote(e.target.value)}
                />
              </label>
              <Button type="button" disabled={busy} onClick={() => void submit()}>
                Confirm {action}
              </Button>
            </div>
          )}
          {message && <p role="status">{message}</p>}
          {!!data?.events.length && (
            <ol className="stock-history" aria-label="Stock history">
              {data.events.map((e, i) => (
                <li key={i}>
                  {formatTime(e.recordedAt)} ·{" "}
                  <span className="sentence">{e.action}</span> · {e.actor} ·{" "}
                  {e.observation}
                </li>
              ))}
            </ol>
          )}
          <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setRefresh(n => n + 1)}>
            Reload shipment stock
          </Button>
        </div>
      )}
    </section>
  );
}
