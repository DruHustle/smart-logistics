/** Turn a stored value such as "in_transit" into words: "In transit". */
export function sentence(value: string) {
  const words = value.replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function units(count: number) {
  return `${count} ${count === 1 ? "unit" : "units"}`;
}

/** The same UTC time the web workspace shows. Other text stays as received. */
export function dateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return (
    date.toLocaleString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "UTC",
    }) + " UTC"
  );
}

const events: Record<string, string> = {
  "shipment.created": "Shipment created",
  "shipment.updated": "Shipment updated",
  "shipment.location": "Location reported",
  "shipment.delivered": "Shipment delivered",
  "shipment.exception": "Exception reported",
  "shipment.corrected": "Record corrected",
};
/** Name a tracking event. A name the app does not know stays as received. */
export function eventName(value: string) {
  return events[value] ?? (/^[a-z_]+$/.test(value) ? sentence(value) : value);
}
