import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { randomUUID } from "expo-crypto";
import { request } from "./api";
import { Action, Body, Card, Field, Heading, Row, styles } from "./ui";
export function CreateShipment({
  session,
  onCreated,
}: {
  session: string;
  onCreated: (id: string) => void;
}) {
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
    request(session, "/api/operations/shipment-providers")
      .then((data: { providers: string[] }) => {
        if (current) setProviders(data.providers);
      })
      .catch((e: Error) => {
        if (current) setMessage(e.message);
      });
    return () => {
      current = false;
    };
  }, [open, session]);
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
      key.current = { form: fingerprint, value: randomUUID() };
    sending.current = true;
    setBusy(true);
    setMessage("");
    try {
      const result = await request(
        session,
        "/api/operations/shipments",
        body,
        key.current.value
      );
      onCreated(String(result.id));
      setOpen(false);
      setReference("");
      setOrigin("");
      setDestination("");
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
  if (!open)
    return <Action title="Create shipment" onPress={() => setOpen(true)} />;
  return (
    <Card>
      <Heading level={2}>New shipment</Heading>
      <Field
        label="Tracking reference"
        value={reference}
        onChangeText={setReference}
        autoCorrect={false}
        maxLength={100}
      />
      <Field
        label="Origin"
        value={origin}
        onChangeText={setOrigin}
        maxLength={255}
      />
      <Field
        label="Destination"
        value={destination}
        onChangeText={setDestination}
        maxLength={255}
      />
      <View style={styles.group}>
        <Heading level={3}>Tracking source</Heading>
        <Row
          title="Workspace operator"
          selected={!provider}
          onPress={() => setProvider("")}
        />
        {providers.map(p => (
          <Row
            key={p}
            title={p}
            selected={provider === p}
            onPress={() => setProvider(p)}
          />
        ))}
      </View>
      {!!message && <Body live>{message}</Body>}
      <Action
        kind="primary"
        title="Save shipment"
        disabled={busy}
        onPress={() => void submit()}
      />
      <Action title="Cancel" disabled={busy} onPress={() => setOpen(false)} />
    </Card>
  );
}
