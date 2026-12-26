import { useEffect, useRef, useState } from "react";
import { PackagePlus } from "lucide-react";
import { useData } from "@/contexts/DataContext";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function CreateShipment({
  onCreated,
}: {
  onCreated: (id: string) => void;
}) {
  const { openDemo, shipmentProviders, createShipment } = useData();
  const [open, setOpen] = useState(false),
    [providers, setProviders] = useState<string[]>([]),
    [provider, setProvider] = useState(""),
    [reference, setReference] = useState(""),
    [origin, setOrigin] = useState(""),
    [destination, setDestination] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const key = useRef<{ form: string; value: string } | null>(null),
    sending = useRef(false);
  useEffect(() => {
    if (!open) return;
    let current = true;
    setMessage("");
    shipmentProviders()
      .then(names => {
        if (current) setProviders(names);
      })
      .catch((e: Error) => {
        if (current) setMessage(e.message);
      });
    return () => {
      current = false;
    };
  }, [open]);
  async function submit() {
    if (sending.current) return;
    const body = {
      trackingNumber: reference.trim(),
      origin: origin.trim(),
      destination: destination.trim(),
      ...(provider && { provider }),
    };
    if (!body.trackingNumber || !body.origin || !body.destination) {
      setMessage("Enter the tracking reference, origin and destination.");
      return;
    }
    const fingerprint = JSON.stringify(body);
    if (key.current?.form !== fingerprint)
      key.current = { form: fingerprint, value: crypto.randomUUID() };
    sending.current = true;
    setBusy(true);
    setMessage("");
    try {
      onCreated(await createShipment(body, key.current.value));
      setOpen(false);
      setReference("");
      setOrigin("");
      setDestination("");
      setProvider("");
      key.current = null;
    } catch (e) {
      setMessage(
        e instanceof Error
          ? e.message
          : "Shipment creation could not be confirmed."
      );
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        // Keep the dialog open while a save is in flight so its result is shown.
        if (!busy) setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <PackagePlus size={15} aria-hidden="true" />
          Create shipment
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create shipment</DialogTitle>
          <DialogDescription>
            {openDemo
              ? "Try it with your own route. In the demo the shipment stays in this tab and disappears when you reload."
              : "Record a shipment in this workspace. Carrier updates appear once a connected source reports on the same tracking reference."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={e => {
            e.preventDefault();
            void submit();
          }}
        >
          <label className="field">
            Tracking reference
            <input
              value={reference}
              maxLength={100}
              autoComplete="off"
              onChange={e => setReference(e.target.value)}
              required
            />
          </label>
          <label className="field">
            Origin
            <input
              value={origin}
              maxLength={255}
              onChange={e => setOrigin(e.target.value)}
              required
            />
          </label>
          <label className="field">
            Destination
            <input
              value={destination}
              maxLength={255}
              onChange={e => setDestination(e.target.value)}
              required
            />
          </label>
          <label className="field">
            Tracking source
            <select
              aria-label="Tracking source"
              value={provider}
              onChange={e => setProvider(e.target.value)}
            >
              <option value="">Entered manually</option>
              {providers.map(p => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          {message && (
            <p role="status" className="text-sm">
              {message}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save shipment"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
