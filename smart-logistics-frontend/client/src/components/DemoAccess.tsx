import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "./ui/button";
import {
  demoBase,
  rememberedPlace,
  rememberPlace,
  requestSignIn,
} from "@/lib/open-demo";
import { routeFor } from "@/lib/routes";
import { DEMO_AS_OF, formatTime } from "@/lib/workspace";

/** Opens a demo page from the first page, keeping the visitor's place there. */
export function DemoLink({
  page = "",
  className,
  children,
}: {
  page?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a
      className={className}
      href={`#${demoBase}${page}`}
      onClick={rememberPlace}
    >
      {children}
    </a>
  );
}

/**
 * Leaves the demo for the real sign-in, aimed at the page the visitor was
 * signing in for, or else at the section they are looking at.
 */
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
        navigate("~" + (rememberedPlace() ?? routeFor(path)?.href ?? "/"));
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
      <Link href={"~" + (rememberedPlace() ?? "/")}>Leave demo</Link>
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
