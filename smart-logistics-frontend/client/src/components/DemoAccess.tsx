import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "./ui/button";
import { requestSignIn } from "@/lib/open-demo";
import { routeFor } from "@/lib/routes";
import { DEMO_AS_OF, formatTime } from "@/lib/workspace";

/** Leaves the demo for the real sign-in, aimed at the same section. */
function SignIn({ variant }: { variant?: "outline" }) {
  const [path, navigate] = useLocation();
  return (
    <Button
      type="button"
      size="sm"
      variant={variant}
      onClick={() => {
        requestSignIn();
        // Sample record numbers mean nothing in a real workspace.
        navigate("~" + (routeFor(path)?.href ?? "/"));
      }}
    >
      Sign in
    </Button>
  );
}

/** Always visible in the open demo: what this is, and both ways out. */
export function DemoBar() {
  return (
    <section className="demo-bar" aria-label="About this demo">
      <p>
        <strong>Demo with sample data</strong>
        <span> · As of {formatTime(DEMO_AS_OF)}</span>
      </p>
      <Link href="~/">Leave demo</Link>
      <SignIn />
    </section>
  );
}

/** One sentence and a way forward where the demo has nothing real to act on. */
export function AccountNeeded({ children }: { children: ReactNode }) {
  return (
    <div className="account-needed">
      <p>{children}</p>
      <SignIn variant="outline" />
    </div>
  );
}
