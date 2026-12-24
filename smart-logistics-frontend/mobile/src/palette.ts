// Colours match the web workspace. Every text pair passes 4.5:1 (see the test).
export const light = {
  ground: "#f3f6fa",
  surface: "#ffffff",
  text: "#172b42",
  muted: "#51657b",
  line: "#d7e1eb",
  control: "#6f8396",
  accent: "#077387",
  onAccent: "#ffffff",
  tint: "#e0f0f3",
  notice: "#8a2f3c",
  noticeGround: "#fbecee",
};
export type Palette = typeof light;
export const dark: Palette = {
  ground: "#0d1725",
  surface: "#142235",
  text: "#e5edf6",
  muted: "#a6b7c9",
  line: "#2a3d52",
  control: "#7d92a8",
  accent: "#5ed3e4",
  onAccent: "#102332",
  tint: "#17384a",
  notice: "#ffacb6",
  noticeGround: "#3a1f2a",
};
/** The opening is always dark, in light and dark appearance. */
export const openingTheme = {
  ink: "#08202b",
  accent: "#5ed3e4",
  onAccent: "#05212a",
  text: "#f4f8fc",
  soft: "#d3e2ea",
};
export const lockupTint = "#a6e9f2";
