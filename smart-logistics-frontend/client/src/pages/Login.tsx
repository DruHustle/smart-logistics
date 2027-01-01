import { DEMO_ACCOUNTS, type DemoAccount } from "../../../shared/demo-accounts";
import { OnesaLockup } from "@/components/OnesaLockup";
import {
  EntrySplit,
  OpeningArt,
  entryLead,
  entryTitle,
} from "@/components/Opening";
import { useHashQuery } from "@/lib/hash-location";
import { DemoLink } from "@/components/DemoAccess";
import { isOpenDemo, takeSignInRequest } from "@/lib/open-demo";
import { safeSessionStorage } from "@/lib/storage";
import {
  hostedWorkspace,
  identityRegistration,
  rememberRegistration,
  resumeRegistration,
  identityRecovery,
} from "@/lib/portal-account";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import PublicPreview from "@/components/PublicPreview";
import { Lock, Mail, Eye, EyeOff } from "lucide-react";
import { EntryFooter } from "@/components/EntryFooter";
import { apiAuthService } from "@/lib/api-auth";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { useLocation } from "wouter";

export default function Login() {
  const { login } = useAuth();
  const [, navigate] = useLocation();
  const query = useHashQuery();
  const liveRequested = query.get("mode") === "live";
  const onesaResult = query.get("onesa");
  const [onesaEntry, setOnesaEntry] = useState<{enabled:boolean;signup:boolean} | null>(null);
  const onesaEnabled = onesaEntry?.enabled ?? null;
  useEffect(() => {
    let active = true;
    apiAuthService
      .onesaEntry()
      .then(entry => {
        if (active) setOnesaEntry(entry);
      })
      .catch(() => {
        if (active) setOnesaEntry({enabled:false,signup:false});
      });
    return () => {
      active = false;
    };
  }, []);
  const [signInMode, setSignInMode] = useState<"live" | "demo">("live");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const linkRequested = onesaEnabled && onesaResult === "link";
  // The hosted page needs no form unless two accounts are being linked.
  const showForm = !hostedWorkspace || signInMode === "demo" || linkRequested;
  // The Sign in button speaks for itself on the hosted page; the status line
  // only appears when there is something to add.
  const signInStatus =
    signInMode === "demo"
      ? "Demo sign-in · Example data only"
      : liveRequested
        ? hostedWorkspace
          ? "Sign in to view live data."
          : "Sign in with your workspace account to view live data."
        : hostedWorkspace
          ? isLoading
            ? "Opening sign-in…"
            : ""
          : "Live access requires an approved workspace.";

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hostedWorkspace && signInMode === "live") {
      if (linkRequested) await signInWithOnesa(true);
      return;
    }
    setIsLoading(true);

    try {
      const result = await login(email, password, signInMode);
      if (result.success) {
        const destination = safeSessionStorage.getItem("imsop:return-to");
        safeSessionStorage.removeItem("imsop:return-to");
        safeSessionStorage.removeItem("imsop:session-expired");
        navigate(
          destination?.startsWith("#/") &&
            !/^#\/(login|reset-password|forgot-password)/.test(destination)
            ? destination.slice(1)
            : "/"
        );
      } else {
        toast.error(result.error || "Login failed");
      }
    } catch (error) {
      toast.error("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!onesaEnabled) return;
    const fromDemo = takeSignInRequest() && hostedWorkspace;
    if (fromDemo || resumeRegistration()) void signInWithOnesa();
  }, [onesaEnabled]);

  async function signInWithOnesa(link = false, destination?: string, signup = false) {
    setIsLoading(true);
    try {
      await apiAuthService.startOnesa(
        link ? { email: email.trim(), password } : undefined,
        destination,
        signup,
      );
    } catch (error) {
      // They have moved on to the demo; it should not report on this attempt.
      if (isOpenDemo()) return;
      toast.error(
        error instanceof Error ? error.message : "Sign-in is unavailable."
      );
      setIsLoading(false);
    }
  }

  const fillDemoCredentials = (account: DemoAccount) => {
    setSignInMode("demo");
    setShowPassword(false);
    setEmail(account.email);
    setPassword(account.password);
  };

  const retrySignIn = () => {
    setOnesaEntry(null);
    void apiAuthService
      .onesaEntry()
      .then(setOnesaEntry)
      .catch(() => setOnesaEntry({ enabled: false, signup: false }));
  };
  const signUp = () => {
    if (!hostedWorkspace) return navigate("/register");
    if (onesaEntry?.enabled && onesaEntry.signup)
      return void signInWithOnesa(false, undefined, true);
    rememberRegistration();
    window.location.assign(identityRegistration("user"));
  };
  const signUpWaiting =
    isLoading || (hostedWorkspace && onesaEnabled === null);

  // Messages about this attempt come before the action they explain.
  const notices = (
    <>
      {safeSessionStorage.getItem("imsop:session-expired") && (
        <p role="status" className="entry-notice">
          Your session expired. Sign in to return to your work.
        </p>
      )}
      {safeSessionStorage.getItem("imsop:signout-pending") && (
        <p role="alert" className="entry-notice">
          Server sign out was not confirmed. This device is locked locally.
          Signing in retries sign out first.
        </p>
      )}
      {onesaResult && (
        <p role="alert" className="entry-notice">
          {onesaResult === "link"
            ? "This email already has a Logistics account. Enter its email and password below, then choose Link account with Onesa to confirm both accounts."
            : onesaResult === "cancelled"
              ? "Sign-in was cancelled. You can try again."
              : onesaResult === "verify"
                ? "Confirm your email address first. Open the link in our email, then sign in again."
                : onesaResult === "denied"
                  ? "Onesa did not open Logistics for this account. If you have just signed up, confirm your email address first. Otherwise, try again in a few minutes or ask your administrator. Administrators must complete MFA."
                  : onesaResult === "unavailable"
                    ? "Sign-in is temporarily unavailable. Please try again."
                    : "This sign-in has expired. Please start again."}
        </p>
      )}
    </>
  );
  const status = (
    <p role="status" className={signInStatus ? "entry-status" : "sr-only"}>
      {signInStatus}
    </p>
  );
  const unavailable = hostedWorkspace &&
    onesaEnabled === false &&
    signInMode === "live" && (
      <div role="status" className="entry-notice">
        <p>Sign-in is unavailable. Try again shortly.</p>
        <button type="button" disabled={isLoading} onClick={retrySignIn}>
          Retry sign-in
        </button>
      </div>
    );

  if (!showForm) {
    // Someone coming back to their own work signs in first; everyone else can
    // look around first. Each action appears once.
    const returning =
      !!onesaResult ||
      liveRequested ||
      !!safeSessionStorage.getItem("imsop:session-expired") ||
      !!safeSessionStorage.getItem("imsop:signout-pending");
    const signIn = (className?: string) => (
      <button
        type="button"
        className={className}
        disabled={isLoading}
        onClick={() => void signInWithOnesa()}
      >
        Sign in
      </button>
    );
    const demo = (className?: string) => (
      <DemoLink className={className}>Explore the demo</DemoLink>
    );
    return (
      <div className="entry-page">
        <main>
          <div className="opening">
            <OpeningArt />
            <div className="opening-bar">
              <OnesaLockup size={30} tone="onDark" />
              {returning ? demo() : signIn()}
            </div>
            <div className="opening-copy">
              <h1>{entryTitle}</h1>
              <p>{entryLead}</p>
              {notices}
              {status}
              <div className="opening-actions">
                {returning
                  ? signIn("opening-primary")
                  : demo("opening-primary")}
                <button
                  type="button"
                  className="opening-secondary"
                  disabled={signUpWaiting}
                  onClick={signUp}
                >
                  Create account
                </button>
              </div>
              {unavailable}
              <small>
                The demo is open to everyone. Live data appears once an
                administrator adds you to a workspace.{" "}
                <a
                  href={identityRegistration("admin")}
                  onClick={rememberRegistration}
                >
                  Request administrator access
                </a>
              </small>
            </div>
          </div>
          <PublicPreview />
        </main>
        <EntryFooter />
      </div>
    );
  }

  return (
    <EntrySplit headline>
      <h2>{linkRequested ? "Link your account" : "Sign in"}</h2>
      {status}
      {notices}
      {signInMode === "demo" && (
        <Button
          variant="outline"
          className="w-full"
          onClick={() => {
            setSignInMode("live");
            setEmail("");
            setPassword("");
          }}
        >
          Use live sign-in
        </Button>
      )}
      {unavailable}
      <form onSubmit={handleLogin}>
        <div className="entry-field">
          <Label htmlFor="email">Email</Label>
          <div className="relative">
            <Mail className="entry-field-icon" aria-hidden="true" />
            <Input
              id="email"
              readOnly={hostedWorkspace && signInMode === "demo"}
              type="email"
              autoComplete="email"
              placeholder="Enter your email"
              value={email}
              onChange={e => {
                if (hostedWorkspace && signInMode === "demo") return;
                if (signInMode === "demo") setPassword("");
                setEmail(e.target.value);
                setSignInMode("live");
              }}
              className="h-12 pl-10"
              required
            />
          </div>
        </div>
        <div className="entry-field">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <button
              type="button"
              onClick={() =>
                hostedWorkspace
                  ? window.location.assign(identityRecovery)
                  : navigate("/forgot-password")
              }
              className="entry-link"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <Lock className="entry-field-icon" aria-hidden="true" />
            <Input
              id="password"
              readOnly={hostedWorkspace && signInMode === "demo"}
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="h-12 pl-10 pr-12"
              required
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              onClick={() => setShowPassword(!showPassword)}
              className="entry-reveal"
            >
              {showPassword ? <EyeOff /> : <Eye />}
            </button>
          </div>
        </div>

        <Button type="submit" disabled={isLoading} className="entry-submit">
          {isLoading
            ? "Signing in..."
            : hostedWorkspace && linkRequested && signInMode === "live"
              ? "Link account with Onesa"
              : "Sign In"}
        </Button>
        {!hostedWorkspace &&
          onesaEnabled &&
          signInMode === "live" &&
          onesaResult === "link" && (
            <Button
              type="button"
              variant="outline"
              className="entry-submit"
              disabled={isLoading || !email || !password}
              onClick={() => void signInWithOnesa(true)}
            >
              Link account with Onesa
            </Button>
          )}
      </form>
      {(hostedWorkspace || onesaEnabled) && signInMode === "live" && (
        <Button
          variant="outline"
          className="entry-submit"
          disabled={isLoading}
          onClick={() => void signInWithOnesa()}
        >
          {hostedWorkspace ? "Sign in" : "Sign in with Onesa"}
        </Button>
      )}

      <p className="entry-alternative">
        New to Onesa Logistics?{" "}
        <button type="button" disabled={signUpWaiting} onClick={signUp}>
          Sign up
        </button>
        {hostedWorkspace && (
          <a
            href={identityRegistration("admin")}
            onClick={rememberRegistration}
          >
            Request administrator access
          </a>
        )}
      </p>

      {!hostedWorkspace && (
        <details open={!liveRequested} className="entry-demo">
          <summary>Demo accounts</summary>
          <p>
            Choose a role to fill the sign-in form. Each account uses sample
            logistics data.
          </p>
          <div role="group" aria-label="Demo accounts">
            {DEMO_ACCOUNTS.map(account => (
              <Button
                key={account.id}
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11 px-2"
                title={account.description}
                aria-pressed={signInMode === "demo" && email === account.email}
                disabled={isLoading}
                onClick={() => fillDemoCredentials(account)}
              >
                {account.label}
              </Button>
            ))}
          </div>
        </details>
      )}
    </EntrySplit>
  );
}
