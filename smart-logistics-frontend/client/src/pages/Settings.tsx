import { NodeRedPackages } from "@/components/NodeRedPackages";
import { NotificationDeliveryPreferences } from "@/components/NotificationDeliveryPreferences";
import { PageHeader, Panel } from "@/components/Workspace";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { usePreferences } from "@/contexts/ThemeContext";
import { useData } from "@/contexts/DataContext";
import { useAuth } from "@/contexts/AuthContext";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { ExternalLink } from "lucide-react";
import {
  hostedWorkspace,
  onesaAdministration,
  portalSecurity,
} from "@/lib/portal-account";
export default function Settings() {
  const { preferences, update } = usePreferences();
  const { mode } = useData();
  const { user } = useAuth();
  return (
    <>
      <PageHeader
        eyebrow="Account"
        title="Preferences"
        description="Appearance applies to this device. Notification choices follow your account."
      />
      <div className="max-w-3xl space-y-5">
        <Panel title="Appearance">
          <div className="preference-row theme-preference">
            <div>
              <h3>Theme</h3>
              <p className="muted">
                Auto follows your device’s light or dark setting.
              </p>
            </div>
            <ThemeSwitcher labelled label="Appearance theme" />
          </div>
          <div className="preference-row">
            <div>
              <label htmlFor="reduced-motion">Reduced motion</label>
              <p className="muted">
                Minimize motion. Operating-system reduced motion is always
                respected.
              </p>
            </div>
            <Switch
              id="reduced-motion"
              checked={preferences.reducedMotion}
              onCheckedChange={reducedMotion => update({ reducedMotion })}
            />
          </div>
          <div className="preference-row">
            <div>
              <label htmlFor="contrast">High contrast</label>
              <p className="muted">
                Increase text and boundary contrast throughout the workspace.
              </p>
            </div>
            <Switch
              id="contrast"
              checked={preferences.contrast}
              onCheckedChange={contrast => update({ contrast })}
            />
          </div>
        </Panel>
        <Panel title="Notifications">
          {mode === "demo" && (
            <div className="preference-row">
              <div>
                <label htmlFor="shipment-notifications">
                  Demo shipment alerts
                </label>
                <p className="muted">
                  Show sample shipment exceptions in the notification panel.
                </p>
              </div>
              <Switch
                id="shipment-notifications"
                checked={preferences.shipmentNotifications}
                onCheckedChange={shipmentNotifications =>
                  update({ shipmentNotifications })
                }
              />
            </div>
          )}
          <NotificationDeliveryPreferences />
        </Panel>
        <NodeRedPackages />
        {hostedWorkspace && mode === "live" && (
          <Panel title="Sign-in and security">
            <div className="preference-row action-row">
              <div>
                <h3>Password and two-step sign-in</h3>
                <p className="muted">
                  Your Onesa account signs you in to every Onesa product.
                  Change your password and two-step sign-in there.
                </p>
              </div>
              <Button asChild variant="outline">
                <a href={portalSecurity}>
                  Manage Onesa account
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              </Button>
            </div>
          </Panel>
        )}
        {user?.role === "admin" && (
          <Panel title="Administration">
            <div className="preference-row action-row">
              <div>
                <h3>Onesa Logistics administrators</h3>
                <p className="muted">
                  Review who can administer Onesa Logistics for your
                  organisation. Administrators confirm their sign-in with a
                  code.
                </p>
              </div>
              <Button asChild variant="outline">
                <a href={onesaAdministration}>
                  Manage administrators
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              </Button>
            </div>
          </Panel>
        )}
      </div>
    </>
  );
}
