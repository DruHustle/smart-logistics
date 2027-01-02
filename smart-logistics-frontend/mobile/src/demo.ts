import { origin } from "./config";

/** The open web demo: sample data, no account. It opens in the browser. */
export const demoAddress = origin + "/demo";

/** If no browser opens, the address is shown, so it can be typed in by hand. */
export async function openDemo(
  openURL: (url: string) => Promise<unknown>,
  alert: (title: string, message: string) => void
) {
  try {
    await openURL(demoAddress);
  } catch {
    alert("Page not opened", "Open " + demoAddress + " in your browser.");
  }
}
