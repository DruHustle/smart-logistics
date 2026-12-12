import type { CSSProperties } from "react";
import { Truck } from "lucide-react";

/**
 * The Onesa product lockup: the Logistics truck, "onesa" and a small
 * "logistics" on the same baseline. One accessible name for the whole
 * lockup; the parts are hidden so it is not read twice.
 *
 * `size` is the wordmark size in px (scaled as rem so text zoom applies).
 * `tone="onDark"` is for surfaces that stay dark in both themes (sidebar,
 * the sign-in hero); otherwise colours follow the light or dark theme.
 */
export const lockupName = "Onesa Logistics";

export function OnesaLockup({
  size = 22,
  tone = "auto",
  className,
}: {
  size?: number;
  tone?: "auto" | "onDark";
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label={lockupName}
      className={["onesa-lockup", tone === "onDark" && "on-dark", className]
        .filter(Boolean)
        .join(" ")}
      style={{ "--lockup-size": `${size / 16}rem` } as CSSProperties}
    >
      <Truck className="onesa-lockup-mark" strokeWidth={2.25} aria-hidden="true" />
      <span className="onesa-lockup-text" aria-hidden="true">
        <span className="onesa-lockup-word">onesa</span>
        <span className="onesa-lockup-product">logistics</span>
      </span>
    </span>
  );
}
