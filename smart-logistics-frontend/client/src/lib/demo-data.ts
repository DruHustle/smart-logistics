import {
  DEMO_AS_OF,
  normalizeOrder,
  normalizeShipment,
  statusLabel,
  type OperationalOrder,
  type Shipment,
  type TrackingEvent,
} from "./workspace";

/**
 * One invented freight operation, shared by the open demo and the signed-in
 * sample mode. Carriers, customers and numbers are made up; every time is
 * relative to `asOf`. Events, positions and arrivals agree with each other
 * because all pages read this one description.
 */
const provider = "Demo logistics feed";
const ocean = "Brinmarra Ocean Line";
const sea = "Halvenor Sea Freight";
const air = "Skylarq Air Cargo";
const road = "Rovanta Road Freight";
const rail = "Railmora";

type Moment = { day: number; at: string } | { hours: number };
/** A calendar day around "today" at a fixed UTC time. */
const day = (offset: number, at = "12:00"): Moment => ({ day: offset, at });
/** Hours around the as-of time; negative is in the past. */
const hours = (offset: number): Moment => ({ hours: offset });

interface Sample {
  number: string;
  from: string;
  to: string;
  status: string;
  carrier: string;
  mode: string;
  created: Moment;
  /** Carrier confirmed the booking; nothing collected yet. */
  confirmed?: Moment;
  pickedUp?: Moment;
  promised: Moment;
  /** Current estimate when it differs from the promise. */
  expected?: Moment;
  arrived?: Moment;
  /** Reported positions, oldest first; the last one is the latest update. */
  seen?: [Moment, number, number][];
}

const samples: Sample[] = [
  {
    number: "SHP-8829",
    from: "Shanghai, China",
    to: "Rotterdam, Netherlands",
    status: "in_transit",
    carrier: ocean,
    mode: "ocean",
    created: day(-17, "08:20"),
    pickedUp: day(-15, "05:10"),
    promised: day(13, "06:00"),
    seen: [
      [day(-11, "04:00"), 9.8, 109.9],
      [day(-8, "16:00"), 1.2, 103.6],
      [day(-4, "10:00"), 5.7, 80.2],
      [hours(-1), 11.2, 57.8],
    ],
  },
  {
    number: "SHP-9921",
    from: "Hamburg, Germany",
    to: "New York, United States",
    status: "delayed",
    carrier: sea,
    mode: "sea",
    created: day(-15, "09:45"),
    pickedUp: day(-12, "14:30"),
    promised: day(-1, "12:00"),
    expected: day(2, "15:00"),
    seen: [
      [day(-9, "09:00"), 49.7, -5.4],
      [day(-6, "09:00"), 47.9, -27.6],
      [hours(-51), 43.6, -48.9],
    ],
  },
  {
    number: "SHP-7732",
    from: "Singapore",
    to: "Sydney, Australia",
    status: "delivered",
    carrier: air,
    mode: "air",
    created: day(-6, "03:15"),
    pickedUp: day(-4, "22:40"),
    promised: day(-3, "12:00"),
    arrived: day(-3, "08:35"),
  },
  {
    number: "SHP-6640",
    from: "Harare, Zimbabwe",
    to: "Johannesburg, South Africa",
    status: "pending",
    carrier: road,
    mode: "road",
    created: day(-2, "10:30"),
    confirmed: hours(-5),
    promised: day(3, "16:00"),
  },
  {
    number: "SHP-5531",
    from: "Berlin, Germany",
    to: "Warsaw, Poland",
    status: "in_transit",
    carrier: rail,
    mode: "rail",
    created: day(-5, "11:05"),
    pickedUp: hours(-9),
    promised: day(1, "09:30"),
    seen: [
      [hours(-5), 52.35, 14.55],
      [hours(-1), 52.41, 16.93],
    ],
  },
  {
    number: "SHP-4420",
    from: "Los Angeles, United States",
    to: "Tokyo, Japan",
    status: "exception",
    carrier: ocean,
    mode: "sea",
    created: day(-12, "17:25"),
    pickedUp: day(-9, "20:10"),
    promised: day(2, "08:00"),
    expected: day(7, "08:00"),
    seen: [
      [day(-7, "06:00"), 38.9, -134.2],
      [day(-4, "06:00"), 43.1, -158.7],
      [hours(-3), 43.9, -168.2],
    ],
  },
  {
    number: "SHP-3315",
    from: "Frankfurt distribution centre, Germany",
    to: "Cape Town, South Africa",
    status: "delivered",
    carrier: air,
    mode: "air",
    created: day(-9, "13:50"),
    pickedUp: day(-7, "19:30"),
    promised: day(-6, "16:00"),
    arrived: day(-6, "10:20"),
  },
  {
    number: "SHP-2203",
    from: "Paris, France",
    to: "Madrid, Spain",
    status: "out_for_delivery",
    carrier: road,
    mode: "road",
    created: day(-4, "07:40"),
    pickedUp: hours(-31),
    promised: hours(5),
    seen: [
      [hours(-22), 44.84, -0.58],
      [hours(-9), 42.34, -3.7],
      [hours(-1), 40.53, -3.64],
    ],
  },
  {
    number: "SHP-1102",
    from: "Nairobi, Kenya",
    to: "Mombasa, Kenya",
    status: "in_transit",
    carrier: road,
    mode: "road",
    created: day(-3, "06:55"),
    pickedUp: hours(-7),
    promised: hours(8),
    seen: [
      [hours(-4), -1.52, 37.27],
      [hours(-1), -2.69, 38.17],
    ],
  },
  {
    number: "SHP-1001",
    from: "Antwerp, Belgium",
    to: "Oslo, Norway",
    status: "pending",
    carrier: sea,
    mode: "sea",
    created: day(-1, "15:10"),
    confirmed: hours(-3),
    promised: day(6, "07:00"),
  },
  {
    number: "SHP-1002",
    from: "Lyon, France",
    to: "Milan, Italy",
    status: "delivered",
    carrier: rail,
    mode: "rail",
    created: day(-10, "09:00"),
    pickedUp: day(-8, "18:15"),
    promised: day(-7, "12:00"),
    arrived: day(-6, "14:45"),
  },
  {
    number: "SHP-1003",
    from: "Dubai, UAE",
    to: "London, United Kingdom",
    status: "in_transit",
    carrier: air,
    mode: "air",
    created: day(-2, "05:35"),
    pickedUp: hours(-6),
    promised: hours(9),
    seen: [
      [hours(-3), 36.1, 44.3],
      [hours(-1), 45.2, 27.9],
    ],
  },
  {
    number: "SHP-1104",
    from: "Izmir, Turkey",
    to: "Munich, Germany",
    status: "delayed",
    carrier: road,
    mode: "road",
    created: day(-7, "12:30"),
    pickedUp: day(-4, "06:20"),
    promised: day(-1, "10:00"),
    expected: day(1, "13:00"),
    seen: [
      [day(-3, "08:00"), 42.7, 23.32],
      [day(-2, "11:00"), 44.79, 20.45],
      [hours(-2), 45.81, 15.98],
    ],
  },
  {
    number: "SHP-1105",
    from: "Rotterdam, Netherlands",
    to: "Lagos, Nigeria",
    status: "in_transit",
    carrier: ocean,
    mode: "sea",
    created: day(-11, "14:15"),
    pickedUp: day(-8, "21:00"),
    promised: day(5, "09:00"),
    seen: [
      [day(-5, "12:00"), 38.4, -10.6],
      [hours(-2), 14.7, -18.9],
    ],
  },
  {
    number: "SHP-1106",
    from: "Santos, Brazil",
    to: "Lisbon, Portugal",
    status: "in_transit",
    carrier: sea,
    mode: "sea",
    created: day(-13, "16:40"),
    pickedUp: day(-10, "11:25"),
    promised: day(4, "18:00"),
    seen: [
      [day(-6, "12:00"), -9.8, -33.4],
      [hours(-1), 17.9, -26.8],
    ],
  },
  {
    number: "SHP-1107",
    from: "Toronto, Canada",
    to: "Chicago, United States",
    status: "delivered",
    carrier: road,
    mode: "road",
    created: day(-14, "15:20"),
    pickedUp: day(-12, "11:00"),
    promised: day(-11, "20:00"),
    arrived: day(-11, "16:05"),
  },
  {
    number: "SHP-1108",
    from: "Copenhagen, Denmark",
    to: "Stockholm, Sweden",
    status: "delivered",
    carrier: rail,
    mode: "rail",
    created: day(-13, "08:10"),
    pickedUp: day(-10, "17:45"),
    promised: day(-9, "12:00"),
    arrived: day(-9, "09:50"),
  },
  {
    number: "SHP-1109",
    from: "Mumbai, India",
    to: "Durban, South Africa",
    status: "delivered",
    carrier: ocean,
    mode: "sea",
    created: day(-27, "10:05"),
    pickedUp: day(-24, "13:30"),
    promised: day(-10, "12:00"),
    arrived: day(-9, "17:20"),
  },
  {
    number: "SHP-1110",
    from: "Seoul, South Korea",
    to: "Vancouver, Canada",
    status: "delivered",
    carrier: air,
    mode: "air",
    created: day(-5, "04:25"),
    pickedUp: day(-3, "23:10"),
    promised: day(-1, "12:00"),
    arrived: day(-2, "19:40"),
  },
  {
    number: "SHP-1111",
    from: "Warsaw, Poland",
    to: "Vienna, Austria",
    status: "delivered",
    carrier: road,
    mode: "road",
    created: day(-6, "13:35"),
    pickedUp: day(-4, "07:00"),
    promised: day(-3, "18:00"),
    arrived: day(-3, "15:25"),
  },
];

const orders: {
  number: number;
  customer: number;
  amount: string;
  currency: string;
  status: string;
  created: Moment;
}[] = [
  { number: 1049, customer: 118, amount: "3275.00", currency: "EUR", status: "pending", created: day(-1, "09:20") },
  { number: 1048, customer: 42, amount: "18640.00", currency: "USD", status: "pending", created: day(-2, "13:05") },
  { number: 1047, customer: 84, amount: "7420.80", currency: "EUR", status: "processing", created: day(-3, "08:45") },
  { number: 1046, customer: 63, amount: "12450.00", currency: "EUR", status: "processing", created: day(-5, "10:30") },
  { number: 1045, customer: 97, amount: "2190.40", currency: "GBP", status: "processing", created: day(-6, "15:50") },
  { number: 1044, customer: 42, amount: "9985.00", currency: "USD", status: "completed", created: day(-9, "11:15") },
  { number: 1043, customer: 118, amount: "850.50", currency: "EUR", status: "completed", created: day(-12, "09:00") },
  { number: 1042, customer: 71, amount: "15300.00", currency: "EUR", status: "completed", created: day(-16, "14:25") },
  { number: 1041, customer: 84, amount: "6120.75", currency: "EUR", status: "completed", created: day(-21, "12:10") },
];

const time = (asOf: string, moment: Moment) => {
  const at = new Date(asOf);
  if ("hours" in moment) at.setTime(at.getTime() + moment.hours * 3600_000);
  else {
    const [hour, minute] = moment.at.split(":").map(Number);
    at.setUTCDate(at.getUTCDate() + moment.day);
    at.setUTCHours(hour, minute, 0, 0);
  }
  return at.toISOString();
};
const minutesLater = (at: string, minutes: number) =>
  new Date(Date.parse(at) + minutes * 60_000).toISOString();

export interface SampleWorkspace {
  shipments: Shipment[];
  orders: OperationalOrder[];
  /** Newest first, as the live tracking page lists them. */
  events: (shipmentId: string) => TrackingEvent[];
}

export function sampleWorkspace(asOf: string): SampleWorkspace {
  const at = (moment: Moment) => time(asOf, moment);
  const events = new Map<string, TrackingEvent[]>();
  const shipments = samples.map((sample, index) => {
    const id = String(index + 1);
    const history: Omit<TrackingEvent, "id" | "provider" | "receivedAt">[] = [
      { eventType: "shipment.created", occurredAt: at(sample.created) },
    ];
    if (sample.confirmed)
      history.push({
        eventType: "shipment.updated",
        occurredAt: at(sample.confirmed),
      });
    if (sample.pickedUp)
      history.push({ eventType: "picked_up", occurredAt: at(sample.pickedUp) });
    sample.seen?.forEach(([moment, lat, lng], i, seen) => {
      const latest = i === seen.length - 1;
      history.push({
        eventType: latest ? sample.status : "shipment.location",
        occurredAt: at(moment),
        status: statusLabel(latest ? sample.status : "in_transit"),
        position: { lat, lng },
      });
    });
    if (sample.arrived)
      history.push({
        eventType: "shipment.delivered",
        occurredAt: at(sample.arrived),
        status: "Delivered",
      });
    const recorded = history.map((event, i) => ({
      ...event,
      id: `${id}-${i + 1}`,
      provider,
      receivedAt: minutesLater(event.occurredAt, 2),
    }));
    events.set(id, recorded.reverse());
    const latest = recorded[0],
      position = sample.seen?.at(-1);
    return normalizeShipment({
      id: index + 1,
      trackingNumber: sample.number,
      origin: sample.from,
      destination: sample.to,
      status: sample.status,
      carrier: sample.carrier,
      transportMode: sample.mode,
      latitude: position?.[1] ?? null,
      longitude: position?.[2] ?? null,
      createdAt: at(sample.created),
      estimatedArrival: at(sample.expected ?? sample.promised),
      promisedArrival: at(sample.promised),
      actualArrival: sample.arrived ? at(sample.arrived) : null,
      observedAt: latest.occurredAt,
      receivedAt: latest.receivedAt,
      provider,
    });
  });
  return {
    shipments,
    orders: orders.map((order, index) =>
      normalizeOrder({
        id: 101 + index,
        orderNumber: `ORD-${order.number}`,
        customerId: order.customer,
        totalAmount: order.amount,
        currency: order.currency,
        status: order.status,
        createdAt: at(order.created),
      })
    ),
    events: id => events.get(id) ?? [],
  };
}

const sample = sampleWorkspace(DEMO_AS_OF);
export const demoShipments = sample.shipments;
export const demoOrders = sample.orders;
export const demoEvents = sample.events;
