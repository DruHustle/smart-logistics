import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Router } from "wouter";
import {
  DEMO_AS_OF,
  normalizeShipment,
  type Shipment,
} from "@/lib/workspace";
import { demoOrders, demoShipments } from "@/lib/demo-data";
import { demoBase, takeSignInRequest } from "@/lib/open-demo";
import type { User } from "@/lib/auth-types";
import { AuthContext, type AuthContextType } from "./AuthContext";
import { DataContext, type DataState, type NewShipment } from "./DataContext";
import { PreferencesProvider } from "./ThemeContext";

// A fixed on-screen role, not an identity: no token, no session, no storage.
const visitor: User = {
  id: "demo",
  name: "You",
  email: "",
  role: "admin",
  visitor: true,
};
const needsAccount = async () => ({
  success: false,
  error: "This needs an account.",
});
const auth: AuthContextType = {
  user: visitor,
  isAuthenticated: true,
  isLoading: false,
  login: needsAccount,
  logout: async () => {},
  register: needsAccount,
  requestPasswordReset: needsAccount,
  resetPassword: needsAccount,
  updateProfile: needsAccount,
  changePassword: needsAccount,
};

// Changes last as long as this page: they survive moving around, not a reload.
const kept = new Map<string, string>();
const store: DataState["store"] = {
  getItem: key => kept.get(key) ?? null,
  setItem: (key, value) => void kept.set(key, value),
};
let added: Shipment[] = [];

/**
 * Gives the workspace pages the same two contexts a signed-in person has, with
 * a visitor and sample records in them. The real providers are not mounted, so
 * no session is read, changed or ended while the demo is open.
 */
export default function OpenDemo({ children }: { children: ReactNode }) {
  const [created, setCreated] = useState(added);
  // Coming back to the demo drops a sign-in that was asked for but not started.
  useEffect(() => void takeSignInRequest(), []);
  const createShipment = useCallback(async (shipment: NewShipment) => {
    const taken = [...added, ...demoShipments].some(
      s =>
        s.trackingNumber.toLowerCase() === shipment.trackingNumber.toLowerCase()
    );
    if (taken)
      throw new Error("A shipment with this tracking reference already exists.");
    const id = String(demoShipments.length + added.length + 1);
    added = [
      normalizeShipment({
        id,
        trackingNumber: shipment.trackingNumber,
        origin: shipment.origin,
        destination: shipment.destination,
        status: "pending",
        provider: "workspace-operator",
        createdAt: DEMO_AS_OF,
      }),
      ...added,
    ];
    setCreated(added);
    return id;
  }, []);
  const data = useMemo<DataState>(() => {
    const shipments = [...created, ...demoShipments];
    return {
      openDemo: true,
      store,
      shipmentProviders: async () => [],
      createShipment,
      scope: "demo",
      lastShipmentReadAt: null,
      mode: "demo",
      setMode: () => {},
      demoIdentity: false,
      shipments: {
        status: "ready",
        items: shipments,
        total: shipments.length,
      },
      orders: { status: "ready", items: demoOrders, total: demoOrders.length },
      refresh: () => {},
    };
  }, [created, createShipment]);
  return (
    <AuthContext.Provider value={auth}>
      <PreferencesProvider>
        <DataContext.Provider value={data}>
          <Router base={demoBase}>{children}</Router>
        </DataContext.Provider>
      </PreferencesProvider>
    </AuthContext.Provider>
  );
}
