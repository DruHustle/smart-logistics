import React, { useEffect, useRef, type ReactNode } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
  type TextInputProps,
} from "react-native";
import { dark, light, type Palette } from "./palette";

export function usePalette(): Palette {
  return useColorScheme() === "dark" ? dark : light;
}

/** Let the Android back button leave the current step instead of the app. */
export function useBack(active: boolean, onBack: () => void) {
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  });
  useEffect(() => {
    if (!active) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      latest.current();
      return true;
    });
    return () => sub.remove();
  }, [active]);
}

export function Action({
  title,
  onPress,
  kind = "secondary",
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  kind?: "primary" | "secondary" | "quiet";
  disabled?: boolean;
}) {
  const c = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        kind === "primary" && {
          backgroundColor: c.accent,
          borderColor: c.accent,
        },
        kind === "secondary" && {
          backgroundColor: c.surface,
          borderColor: c.control,
        },
        kind === "quiet" && styles.quiet,
        (pressed || disabled) && { opacity: disabled ? 0.5 : 0.75 },
      ]}
    >
      <Text
        style={[
          styles.actionText,
          { color: kind === "primary" ? c.onAccent : c.accent },
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

/** Switch between the areas of the workspace. Labels wrap as whole words. */
export function Areas<T extends string>({
  areas,
  current,
  onChange,
}: {
  areas: readonly { key: T; label: string }[];
  current: T;
  onChange: (key: T) => void;
}) {
  const c = usePalette();
  return (
    <View accessibilityRole="tablist" style={styles.areas}>
      {areas.map(({ key, label }) => {
        const selected = key === current;
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={() => onChange(key)}
            style={({ pressed }) => [
              styles.area,
              {
                backgroundColor: selected ? c.accent : c.surface,
                borderColor: selected ? c.accent : c.line,
              },
              pressed && { opacity: 0.75 },
            ]}
          >
            <Text
              style={[
                styles.areaText,
                { color: selected ? c.onAccent : c.text },
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A record, or one option of a set when `selected` is given. */
export function Row({
  title,
  note,
  status,
  selected,
  onPress,
}: {
  title: string;
  note?: string;
  status?: string;
  selected?: boolean;
  onPress: () => void;
}) {
  const c = usePalette();
  const option = selected !== undefined;
  return (
    <Pressable
      accessibilityRole={option ? "radio" : "button"}
      accessibilityLabel={[title, note, status].filter(Boolean).join(", ")}
      accessibilityState={option ? { checked: selected } : undefined}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: selected ? c.tint : c.surface,
          borderColor: selected ? c.accent : c.line,
        },
        pressed && { opacity: 0.75 },
      ]}
    >
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: c.text }]}>{title}</Text>
        {!!note && (
          <Text style={[styles.small, { color: c.muted }]}>{note}</Text>
        )}
        {!!status && <Status>{status}</Status>}
      </View>
      <Text
        accessibilityElementsHidden
        importantForAccessibility="no"
        style={[styles.mark, { color: selected ? c.accent : c.muted }]}
      >
        {option ? (selected ? "✓" : "") : "›"}
      </Text>
    </Pressable>
  );
}

export function Status({ children }: { children: string }) {
  const c = usePalette();
  return (
    <View style={[styles.status, { backgroundColor: c.tint }]}>
      <Text style={[styles.statusText, { color: c.text }]}>{children}</Text>
    </View>
  );
}

export function Card({ children }: { children: ReactNode }) {
  const c = usePalette();
  return (
    <View
      style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}
    >
      {children}
    </View>
  );
}

export function Heading({
  children,
  level = 2,
}: {
  children: ReactNode;
  level?: 1 | 2 | 3;
}) {
  const c = usePalette();
  return (
    <Text
      accessibilityRole="header"
      style={[
        level === 1 ? styles.h1 : level === 2 ? styles.h2 : styles.h3,
        { color: c.text },
      ]}
    >
      {children}
    </Text>
  );
}

export function Body({
  children,
  muted = false,
  live = false,
}: {
  children: ReactNode;
  muted?: boolean;
  live?: boolean;
}) {
  const c = usePalette();
  return (
    <Text
      accessibilityLiveRegion={live ? "polite" : undefined}
      style={[styles.body, { color: muted ? c.muted : c.text }]}
    >
      {children}
    </Text>
  );
}

export function Notice({ children }: { children: string }) {
  const c = usePalette();
  return (
    <View style={[styles.notice, { backgroundColor: c.noticeGround }]}>
      <Text
        accessibilityLiveRegion="polite"
        style={[styles.body, { color: c.notice }]}
      >
        {children}
      </Text>
    </View>
  );
}

export function Loading({ label }: { label: string }) {
  const c = usePalette();
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={c.accent} accessibilityLabel={label} />
    </View>
  );
}

/** Dated entries, newest first or as the service returned them. */
export function Entries({
  items,
}: {
  items: { title: string; note?: string }[];
}) {
  const c = usePalette();
  return (
    <View>
      {items.map((item, i) => (
        <View
          key={i}
          style={[
            styles.entry,
            i > 0 && { borderTopWidth: 1, borderTopColor: c.line },
          ]}
        >
          <Text style={[styles.rowTitle, { color: c.text }]}>{item.title}</Text>
          {!!item.note && (
            <Text style={[styles.small, { color: c.muted }]}>{item.note}</Text>
          )}
        </View>
      ))}
    </View>
  );
}

export function Field({
  label,
  multiline,
  editable = true,
  ...input
}: TextInputProps & { label: string }) {
  const c = usePalette();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: c.text }]}>{label}</Text>
      <TextInput
        {...input}
        accessibilityLabel={label}
        multiline={multiline}
        // The page scrolls with the text on iPhone, so the line being written stays in view.
        scrollEnabled={!multiline}
        editable={editable}
        selectionColor={c.accent}
        style={[
          styles.input,
          multiline && styles.multiline,
          {
            color: editable ? c.text : c.muted,
            backgroundColor: editable ? c.surface : c.ground,
            borderColor: c.control,
          },
        ]}
      />
    </View>
  );
}

export const styles = StyleSheet.create({
  section: { gap: 16 },
  group: { gap: 10 },
  h1: { fontSize: 30, lineHeight: 36, fontWeight: "800", letterSpacing: -0.7 },
  h2: { fontSize: 21, lineHeight: 27, fontWeight: "700", letterSpacing: -0.3 },
  h3: { fontSize: 17, lineHeight: 23, fontWeight: "700" },
  body: { fontSize: 16, lineHeight: 23 },
  small: { fontSize: 14, lineHeight: 20 },
  label: { fontSize: 15, fontWeight: "600" },
  action: {
    minHeight: 50,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  quiet: { borderColor: "transparent", paddingHorizontal: 12 },
  actionText: { fontSize: 16, fontWeight: "700", textAlign: "center" },
  areas: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  area: {
    minHeight: 50,
    flexGrow: 1,
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderRadius: 25,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  areaText: { fontSize: 15, fontWeight: "700" },
  row: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  rowText: { flex: 1, gap: 3 },
  rowTitle: { fontSize: 16, lineHeight: 22, fontWeight: "600" },
  mark: { minWidth: 14, fontSize: 20, textAlign: "center" },
  status: {
    alignSelf: "flex-start",
    marginTop: 4,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusText: { fontSize: 13, fontWeight: "600" },
  card: { borderWidth: 1, borderRadius: 18, padding: 18, gap: 12 },
  notice: { borderRadius: 14, padding: 14 },
  loading: { minHeight: 60, justifyContent: "center" },
  entry: { paddingVertical: 12, gap: 3 },
  field: { gap: 6 },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  multiline: { minHeight: 96, textAlignVertical: "top" },
});
