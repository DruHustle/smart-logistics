import { ReactNode, useState } from "react";
import { onesaLinks } from "@/lib/portal-account";
import { Link, useLocation } from "wouter";
import { Button } from "./ui/button";
import { useData, Source, awaitingWorkspace } from "@/contexts/DataContext";
import { useAuth } from "@/contexts/AuthContext";
import { routes, permitted, routeFor } from "@/lib/routes";
import { DEMO_AS_OF, formatTime, isStale, Shipment } from "@/lib/workspace";
import {
  Truck,
  Package,
  AlertTriangle,
  ClipboardList,
  CheckCircle2,
  BarChart3,
  Activity,
  Clock3,
  AlertCircle,
  ArrowUpRight,
  Database,
  RefreshCw,
  Copy,
} from "lucide-react";
const metricIcons = {
  shipments: Truck,
  active: Package,
  attention: AlertTriangle,
  orders: ClipboardList,
  delivered: CheckCircle2,
  performance: BarChart3,
  health: Activity,
  time: Clock3,
  database: Database,
};
export function PageHeader({
  eyebrow,
  title,
  titleAddon,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  titleAddon?: ReactNode;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        {titleAddon ? (
          <div className="page-title-row">
            <h1>{title}</h1>
            {titleAddon}
          </div>
        ) : (
          <h1>{title}</h1>
        )}
        <p className="muted">{description}</p>
      </div>
      {actions && <div className="actions">{actions}</div>}
    </header>
  );
}
export function Panel({
  title,
  description,
  children,
  actions,
  className = "",
}: {
  title?: string;
  description?: string;
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      {title && (
        <div className="panel-header">
          <div>
            <h2>{title}</h2>
            {description && <p className="muted text-sm">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className="panel-body">{children}</div>
    </section>
  );
}
export function Metric({
  label,
  value,
  description,
  href,
  kind,
  visual,
}: {
  kind?: keyof typeof metricIcons;
  visual?: ReactNode;
  label: string;
  value: ReactNode;
  description: string;
  href?: string;
}) {
  const Icon = kind ? metricIcons[kind] : undefined;
  const content = (
    <>
      {Icon && (
        <Icon className={`metric-icon ${kind}`} size={24} aria-hidden="true" />
      )}
      <span className="metric-label">{label}</span>
      <strong>{value}</strong>
      <span className="muted text-xs">{description}</span>
      {visual && <div className="metric-visual">{visual}</div>}
      {href && <ArrowUpRight className="metric-arrow" size={16} />}
    </>
  );
  return href ? (
    <Link href={href} className="metric">
      {content}
    </Link>
  ) : (
    <div className="metric">{content}</div>
  );
}
export function StatusBadge({ value }: { value: string }) {
  const tone = ["Healthy", "Delivered", "Completed"].includes(value)
    ? "good"
    : ["Exception", "Unavailable", "Degraded"].includes(value)
      ? "bad"
      : [
            "Delayed",
            "Pending",
            "Stale",
            "Unknown",
            "Not configured",
            "open",
            "acknowledged",
          ].includes(value)
        ? "warn"
        : "neutral";
  return (
    <span className={`status-badge ${tone}`}>
      <span aria-hidden="true" />
      <span className="status-text">{value}</span>
    </span>
  );
}
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <AlertCircle size={24} aria-hidden="true" />
      <h2>{title}</h2>
      <p className="muted">{description}</p>
      {action}
    </div>
  );
}
export function SourceState<T>({
  source,
  empty = "No records yet",
}: {
  source: Source<T>;
  empty?: string;
}) {
  const { refresh } = useData();
  if (source.status === "loading")
    return (
      <div className="empty-state" role="status">
        <RefreshCw className="animate-spin" />
        <p>Loading records…</p>
      </div>
    );
  if (source.status === "forbidden")
    return (
      <EmptyState
        title={
          awaitingWorkspace(source) ? "Workspace access pending" : "Access denied"
        }
        description={
          source.error ??
          "Your role can't view these records. Ask your administrator for access."
        }
      />
    );
  if (source.status === "unavailable")
    return (
      <div role="alert">
        <EmptyState
          title="Couldn't load records"
          description={source.error ?? "We couldn't load these records."}
          action={
            <Button variant="outline" onClick={refresh}>
              Try again
            </Button>
          }
        />
      </div>
    );
  if (!source.items.length)
    return (
      <EmptyState
        title={empty}
        description="Nothing is recorded here yet. Live data never includes sample records."
      />
    );
  return null;
}
export function SourceNote({
  count,
  total,
}: {
  count?: number;
  total?: number;
}) {
  const { mode, demoIdentity, lastShipmentReadAt, refresh, openDemo } =
    useData();
  const { logout } = useAuth();
  const [, navigate] = useLocation();
  // The demo bar already names the source, and there is nothing to refresh.
  if (openDemo) return null;
  return (
    <div
      data-mode={mode}
      className={`source-note ${mode === "demo" ? "demo-note" : ""}`}
    >
      <Database size={14} aria-hidden="true" />
      <span>
        {mode === "demo"
          ? `Sample data · As of ${formatTime(DEMO_AS_OF)}`
          : "Live data"}
        {count !== undefined &&
          ` · ${total !== undefined ? `${count} of ${total}` : count} ${(total ?? count) === 1 ? "record" : "records"}`}
        {mode === "live" &&
          ` · Updated ${lastShipmentReadAt ? formatTime(lastShipmentReadAt) : "just now"}`}
      </span>
      {demoIdentity && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={async () => {
            await logout();
            navigate("/login?mode=demo");
          }}
        >
          Demo accounts
        </Button>
      )}
      <Button
        variant="ghost"
        size="sm"
        onClick={refresh}
        aria-label="Refresh records"
      >
        <RefreshCw size={14} /> Refresh
      </Button>
    </div>
  );
}
export function SectionNav() {
  const [path] = useLocation();
  const { user } = useAuth();
  const current = routeFor(path);
  if (!current || ["Account", "Workspace"].includes(current.group)) return null;
  return (
    <nav className="section-nav" aria-label={`${current.group} sections`}>
      {routes
        .filter(r => r.group === current.group && permitted(r, user))
        .map(r => (
          <Link
            key={r.id}
            href={r.href}
            aria-current={current.id === r.id ? "page" : undefined}
          >
            {r.label}
          </Link>
        ))}
    </nav>
  );
}
export function Freshness({
  shipment,
  compact = false,
}: {
  shipment: Shipment;
  compact?: boolean;
}) {
  const { mode } = useData();
  const observation = shipment.observedAt
    ? compact
      ? new Date(shipment.observedAt).toLocaleString(undefined, {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
          timeZone: "UTC",
        }) + " UTC"
      : formatTime(shipment.observedAt)
    : null;
  return (
    <span className="freshness" title={formatTime(shipment.observedAt)}>
      {shipment.observedAt
        ? `${isStale(shipment, mode === "demo" ? DEMO_AS_OF : Date.now()) ? "Stale · " : ""}Observed ${observation}`
        : "Observation time unknown"}
    </span>
  );
}
/**
 * Shown when the signed-in account exists but no workspace membership has been
 * provisioned yet (new sign-ups land here). `full` replaces data pages that
 * would otherwise repeat the same pending message in every panel. Sample data
 * is offered explicitly; it is never mixed into the live views.
 */
export function WorkspacePending({
  email,
  full = false,
}: {
  email?: string;
  full?: boolean;
}) {
  const { mode, setMode, shipments, refresh } = useData();
  const [copied, setCopied] = useState(false);
  if (mode !== "live" || !awaitingWorkspace(shipments)) return null;
  const Heading = full ? "h1" : "h2";
  const copy = async () => {
    if (!email) return;
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <section
      role="status"
      aria-labelledby="workspace-pending-title"
      className={full ? "workspace-pending is-full" : "workspace-pending"}
    >
      <Clock3 size={full ? 28 : 20} aria-hidden="true" />
      <div>
        <Heading id="workspace-pending-title">
          Your workspace access is pending
        </Heading>
        <p>
          Your Onesa Logistics account is ready. An administrator needs to add
          you to your team's workspace before live shipments and orders appear
          here.
        </p>
        {full && (
          <ol className="pending-steps">
            <li className="is-done">
              <CheckCircle2 size={22} aria-hidden="true" />
              <span>
                <strong>Account created</strong>
                {email && <>Signed in as {email}</>}
              </span>
            </li>
            <li>
              <span className="step-number" aria-hidden="true">2</span>
              <span>
                <strong>Ask your administrator to add you</strong>
                Send them the email address you signed in with.
                {email && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-2 w-fit"
                    onClick={() => void copy()}
                  >
                    <Copy size={14} aria-hidden="true" />
                    {copied ? "Email copied" : "Copy my email"}
                  </Button>
                )}
              </span>
            </li>
            <li>
              <span className="step-number" aria-hidden="true">3</span>
              <span>
                <strong>Sign in again once you are added</strong>
                Your live shipments and orders then appear on the overview.
              </span>
            </li>
          </ol>
        )}
        <div className="workspace-pending-actions">
          <Button type="button" onClick={() => setMode("demo")}>
            Explore sample data
          </Button>
          <Button type="button" variant="outline" onClick={refresh}>
            <RefreshCw size={14} aria-hidden="true" /> Check again
          </Button>
        </div>
        {full && (
          <p className="pending-help">
            No administrator, or not sure who it is?{" "}
            <a href={onesaLinks.help}>Contact Onesa</a> and we will help you.
          </p>
        )}
      </div>
    </section>
  );
}
