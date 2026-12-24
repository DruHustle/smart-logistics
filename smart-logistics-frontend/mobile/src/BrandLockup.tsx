import React from "react";
import { Image, Text, View } from "react-native";
import { title } from "./config";

/**
 * The Onesa product lockup: the Logistics truck, "onesa", then a small
 * "logistics" on the same baseline. The parts are hidden from assistive
 * technology, so the lockup is announced once, as "Onesa Logistics".
 */
export function BrandLockup({
  text,
  mark,
  size = 26,
}: {
  text: string;
  mark: string;
  size?: number;
}) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={title}
      style={{ flexDirection: "row", alignItems: "center", gap: size * 0.32 }}
    >
      <Image
        source={require("../assets/mark.png")}
        tintColor={mark}
        style={{ width: size, height: size }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      <Text
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        maxFontSizeMultiplier={1.25}
        numberOfLines={1}
      >
        <Text
          style={{
            color: text,
            fontSize: size,
            fontWeight: "800",
            letterSpacing: -0.03 * size,
          }}
        >
          onesa
        </Text>
        <Text style={{ color: mark, fontSize: Math.max(13, size * 0.45) }}>
          {"  "}logistics
        </Text>
      </Text>
    </View>
  );
}
