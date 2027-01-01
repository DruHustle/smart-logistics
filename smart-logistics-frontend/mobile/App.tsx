import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import {
  finish,
  start,
  register,
  registeredDestination,
  registrationReturn,
} from "./src/signin";
import { deleteAccount, privacy, queue, redirect } from "./src/config";
import {
  actionLabel,
  complete,
  detail,
  done,
  keyOf,
  list,
  pageSize,
  SessionExpired,
  signOut,
  validKey,
  type Detail,
  type Item,
} from "./src/api";

import { BrandLockup } from "./src/BrandLockup";
import { sentence } from "./src/format";
import { openDemo } from "./src/demo";
import Opening, {
  OpeningAside,
  OpeningButton,
  OpeningLink,
} from "./src/Opening";
import { lockupTint, openingTheme } from "./src/palette";
import { Receiving } from "./src/Receiving";
import { OperatorRecords } from "./src/OperatorRecords";
import { SampleTour } from "./src/SampleTour";
import {
  Action,
  Areas,
  Body,
  Card,
  Entries,
  Field,
  Heading,
  Loading,
  Notice,
  Row,
  Status,
  styles,
  useBack,
  usePalette,
} from "./src/ui";

const areas = [
  { key: "queue", label: "Exceptions", heading: queue },
  { key: "shipments", label: "Shipments", heading: "Shipments" },
  { key: "receiving", label: "Receiving", heading: "Warehouse receiving" },
] as const;
type Area = (typeof areas)[number]["key"];

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [destination, setDestination] = useState<string | null>(null);
  const [rows, setRows] = useState<Item[]>([]);
  const [record, setRecord] = useState<Detail | null>(null);
  const [outcome, setOutcome] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [area, setArea] = useState<Area>("queue");
  const [tour, setTour] = useState(false);
  const c = usePalette();
  const darkAppearance = useColorScheme() === "dark";
  const page = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const submitting = useRef(false);
  const registrationBrowser = useRef<{ returned: boolean } | null>(null);
  const safeError = (e: unknown) => {
    if (!(e instanceof Error)) return setInfo("Please try again.");
    if (e.message === "onesa_cancelled")
      return setInfo("Sign-in was cancelled. You can try again.");
    if (e.message === "onesa_verify")
      return setInfo(
        "Confirm your email address first. Open the link in our email, then sign in again."
      );
    if (e.message === "onesa_denied")
      return setInfo(
        "Onesa did not open Logistics for this account. If you have just signed up, confirm your email address first. Otherwise, try again in a few minutes or ask your administrator."
      );
    if (e.message === "unauthorized")
      return setInfo("This sign-in attempt expired. Please try again.");
    setInfo(e.message);
  };
  function fail(e: unknown) {
    if (e instanceof SessionExpired) {
      setToken(null);
      setRows([]);
      setRecord(null);
    }
    safeError(e);
  }
  async function enroll(audience: "user" | "admin") {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    const opening = { returned: false };
    registrationBrowser.current = opening;
    try {
      const url = await register(destination, audience);
      registrationBrowser.current = null;
      submitting.current = false;
      if (url || opening.returned) await receive(registrationReturn);
    } catch (error) {
      fail(error);
    } finally {
      if (registrationBrowser.current === opening)
        registrationBrowser.current = null;
      submitting.current = false;
      setBusy(false);
    }
  }
  async function receive(url: string) {
    try {
      if (url === registrationReturn) {
        if (registrationBrowser.current) {
          registrationBrowser.current.returned = true;
          return;
        }
        if (submitting.current) return;
        submitting.current = true;
        try {
          const requested = await registeredDestination();
          if (requested === undefined) return;
          setBusy(true);
          const target = requested && validKey(requested) ? requested : null;
          setDestination(target);
          const callback = await start(target);
          if (callback) await receive(callback);
        } finally {
          submitting.current = false;
          setBusy(false);
        }
      } else if (url.startsWith(redirect + "?")) {
        const result = await finish(url);
        if (result) {
          setDestination(result.destination);
          setToken(result.session);
          setTour(false);
          setInfo("");
        }
      } else {
        const parsed = new URL(url);
        const key = parsed.pathname.slice(1);
        if (
          parsed.protocol === new URL(redirect).protocol &&
          parsed.host === "record" &&
          validKey(key)
        ) {
          setDestination(key);
          setRecord(null);
          setOutcome("");
          setInfo("");
        }
      }
    } catch (e) {
      safeError(e);
    }
  }
  useEffect(() => {
    const sub = Linking.addEventListener("url", e => {
      void receive(e.url);
    });
    Linking.getInitialURL()
      .then(url => {
        if (url) void receive(url);
      })
      .catch(safeError);
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!token) return;
    let active = true;
    setBusy(true);
    setInfo("");
    setRecord(null);
    setRows([]);
    const load = async () => {
      if (destination) {
        const result = await detail(token, destination);
        if (active) setRecord(result);
      } else {
        const result = await list(token);
        if (active) setRows(result);
      }
    };
    load()
      .catch(e => {
        if (active) fail(e);
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [token, destination, refresh]);
  // A new place, or a message about the last step, starts at the top.
  useEffect(() => {
    page.current?.scrollTo({ y: 0, animated: false });
  }, [token, destination, area, tour]);
  useEffect(() => {
    if (info) page.current?.scrollTo({ y: 0, animated: false });
  }, [info]);
  function backToQueue() {
    setArea("queue");
    setDestination(null);
    setOutcome("");
  }
  const clearInfo = () => setInfo("");
  function openArea(next: Area) {
    setArea(next);
    clearInfo();
  }
  useBack(!token && tour, () => setTour(false));
  useBack(!!token && !destination && area !== "queue", () => openArea("queue"));
  useBack(!!token && !!destination, backToQueue);
  async function login() {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setInfo("");
    try {
      const url = await start(destination);
      if (url) await receive(url);
    } catch (e) {
      safeError(e);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  async function save() {
    if (!token || !record || !outcome.trim() || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    try {
      await complete(token, record.item, outcome.trim());
      setOutcome("");
      setRefresh(r => r + 1);
    } catch (e) {
      fail(e);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  async function logout() {
    if (!token) return;
    setToken(null);
    setDestination(null);
    setArea("queue");
    setOutcome("");
    setRecord(null);
    setRows([]);
    setInfo("");
    try {
      await signOut(token);
    } catch {
      setInfo("Signed out on this device. The server session will expire.");
    }
  }
  if (!token && !tour)
    return (
      <SafeAreaProvider>
        <Opening
          art={require("./assets/opening.jpg")}
          theme={openingTheme}
          lockup={
            <BrandLockup text={openingTheme.text} mark={lockupTint} size={30} />
          }
          title="Every load finds its way."
          lead={
            destination
              ? "Sign in to open the selected record."
              : "Track shipments, receive stock and resolve exceptions."
          }
          note="Live data appears once an administrator adds you to a workspace."
          links={
            <>
              <OpeningLink
                role="button"
                theme={openingTheme}
                onPress={() => setTour(true)}
              >
                See inside
              </OpeningLink>
              <OpeningLink
                role="button"
                theme={openingTheme}
                disabled={busy}
                onPress={() => void enroll("admin")}
              >
                Request administrator access
              </OpeningLink>
              <OpeningLink
                theme={openingTheme}
                onPress={() => void Linking.openURL(privacy).catch(safeError)}
              >
                Privacy
              </OpeningLink>
              <OpeningLink
                theme={openingTheme}
                onPress={() =>
                  void Linking.openURL(deleteAccount).catch(safeError)
                }
              >
                Delete account
              </OpeningLink>
            </>
          }
        >
          {!!info && (
            <Text accessibilityLiveRegion="polite" style={shell.message}>
              {info}
            </Text>
          )}
          <OpeningButton
            theme={openingTheme}
            busy={busy}
            disabled={busy}
            onPress={() => void login()}
          >
            Sign in
          </OpeningButton>
          <OpeningButton
            kind="secondary"
            theme={openingTheme}
            disabled={busy}
            onPress={() => void enroll("user")}
          >
            Sign up
          </OpeningButton>
          <OpeningAside
            theme={openingTheme}
            title="Look around first"
            hint="Demo with sample data. No account needed."
            onPress={() =>
              void openDemo(url => Linking.openURL(url), Alert.alert)
            }
          />
        </Opening>
      </SafeAreaProvider>
    );
  const current = areas.find(a => a.key === area) ?? areas[0];
  return (
    <SafeAreaProvider>
      <StatusBar barStyle={darkAppearance ? "light-content" : "dark-content"} />
      <SafeAreaView style={[shell.safe, { backgroundColor: c.ground }]}>
        {/* Android draws the keyboard over the page, so the page ends above it and
            scrolls the active field into view. The iPhone insets the page itself. */}
        <KeyboardAvoidingView
          behavior="padding"
          enabled={Platform.OS === "android"}
          style={shell.safe}
        >
          <ScrollView
            ref={page}
            automaticallyAdjustKeyboardInsets
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={shell.screen}
          >
            <View style={shell.bar}>
              <BrandLockup
                text={c.text}
                mark={darkAppearance ? lockupTint : c.accent}
              />
              {token ? (
                <Action
                  kind="quiet"
                  title="Sign out"
                  disabled={busy}
                  onPress={() => void logout()}
                />
              ) : (
                <Action
                  kind="quiet"
                  title="Close"
                  onPress={() => setTour(false)}
                />
              )}
            </View>
            {!token ? (
              <>
                <Heading level={1}>Made for freight teams</Heading>
                <Body muted>
                  Three examples with sample data. Sign in to work with your own
                  records.
                </Body>
                {!!info && <Notice>{info}</Notice>}
                <SampleTour />
                <Action
                  kind="primary"
                  title="Sign in"
                  disabled={busy}
                  onPress={() => void login()}
                />
              </>
            ) : destination ? (
              <>
                <Action
                  title={"Back to " + queue.toLowerCase()}
                  onPress={backToQueue}
                />
                <Heading level={1}>{record?.item.title ?? queue}</Heading>
                {!!info && <Notice>{info}</Notice>}
                {busy && <Loading label="Loading" />}
                {record && (
                  <View style={styles.section}>
                    <Card>
                      <Body>{record.item.summary}</Body>
                      <Status>{sentence(record.item.state)}</Status>
                    </Card>
                    {!done(record.item) && (
                      <Card>
                        <Field
                          label="Observed outcome"
                          value={outcome}
                          onChangeText={setOutcome}
                          multiline
                          maxLength={1000}
                        />
                        <Action
                          kind="primary"
                          title={actionLabel}
                          disabled={busy || !outcome.trim()}
                          onPress={() =>
                            Alert.alert(actionLabel, record.item.title, [
                              { text: "Cancel", style: "cancel" },
                              { text: "Confirm", onPress: () => void save() },
                            ])
                          }
                        />
                      </Card>
                    )}
                    <Card>
                      <Heading level={2}>History</Heading>
                      {record.history.length ? (
                        <Entries items={record.history} />
                      ) : (
                        <Body muted>Nothing recorded yet.</Body>
                      )}
                    </Card>
                  </View>
                )}
                <Action
                  kind="quiet"
                  title="Refresh"
                  disabled={busy}
                  onPress={() => setRefresh(n => n + 1)}
                />
              </>
            ) : (
              <>
                <Areas areas={areas} current={area} onChange={openArea} />
                <Heading level={1}>{current.heading}</Heading>
                {!!info && <Notice>{info}</Notice>}
                <Receiving
                  open={area === "receiving"}
                  session={token}
                  onStart={clearInfo}
                  onError={fail}
                />
                <OperatorRecords
                  open={area === "shipments"}
                  session={token}
                  onStart={clearInfo}
                  onError={fail}
                />
                {area === "queue" && (
                  <View style={styles.section}>
                    {busy && <Loading label="Loading" />}
                    <View style={styles.group}>
                      {rows.map(row => (
                        <Row
                          key={keyOf(row)}
                          title={row.title}
                          note={row.summary}
                          status={sentence(row.state)}
                          onPress={() => {
                            setRecord(null);
                            setDestination(keyOf(row));
                            setOutcome("");
                          }}
                        />
                      ))}
                    </View>
                    {!busy && !info && !rows.length && (
                      <Body muted>No shipment exceptions to review.</Body>
                    )}
                    {rows.length === pageSize && (
                      <Body muted>
                        Showing up to {pageSize} exceptions. The web workspace
                        lists them all.
                      </Body>
                    )}
                    <Action
                      kind="quiet"
                      title="Refresh"
                      disabled={busy}
                      onPress={() => setRefresh(n => n + 1)}
                    />
                  </View>
                )}
                <Action
                  kind="quiet"
                  title="Delete account"
                  onPress={() =>
                    void Linking.openURL(deleteAccount).catch(safeError)
                  }
                />
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const shell = StyleSheet.create({
  safe: { flex: 1 },
  screen: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 32,
    gap: 16,
    maxWidth: 760,
    width: "100%",
    alignSelf: "center",
  },
  bar: {
    minHeight: 50,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: 12,
  },
  message: {
    padding: 14,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#123845",
    color: openingTheme.text,
    fontSize: 16,
    lineHeight: 23,
  },
});
