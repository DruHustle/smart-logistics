import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { OnesaLockup } from "@/components/OnesaLockup";

describe("Onesa lockup", () => {
  it("exposes one accessible name and hides its parts", () => {
    const { container } = render(<OnesaLockup />);
    const lockup = screen.getByRole("img", { name: "Onesa Smart Logistics" });
    expect(lockup.textContent).toBe("onesasmart logistics");
    expect(container.querySelector(".onesa-lockup-word")?.textContent).toBe("onesa");
    expect(container.querySelector(".onesa-lockup-product")?.textContent).toBe("smart logistics");
    expect(container.querySelector(".onesa-lockup-text")?.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelector("img")?.getAttribute("alt")).toBe("");
    expect(screen.getAllByRole("img")).toHaveLength(1);
  });

  it("scales with text zoom and keeps the dark-surface tone", () => {
    render(<OnesaLockup size={24} tone="onDark" />);
    const lockup = screen.getByRole("img", { name: "Onesa Smart Logistics" });
    expect(lockup.getAttribute("style")).toContain("--lockup-size: 1.5rem");
    expect(lockup.className).toContain("on-dark");
  });
});
