import { workspaceDestination } from "./portal-account";

/**
 * The open demo: the real workspace pages with sample data, for visitors
 * without an account. It lives at its own address (#/demo) and is chosen only
 * by that address, so there is no stored switch that could reach real data.
 */
export const demoBase = "/demo";

const inDemo = (path: string) => /^\/demo(?:\/|$)/.test(path);

export function isOpenDemo(
  path = window.location.hash.slice(1).split("?")[0]
) {
  return inDemo(path);
}

/** "/demo" is easier to share than "/#/demo"; both open the demo. */
export function openSharedDemoAddress() {
  const { pathname, hash } = window.location;
  const home = import.meta.env.BASE_URL;
  if (!hash && pathname.replace(/\/$/, "") === home + "demo")
    window.history.replaceState(null, "", home + "#" + demoBase);
}

// Where the first page was going to take someone after sign-in, so a look at
// the demo does not lose their place. Both notes below live in memory only.
let place: string | null = null;
export function rememberPlace() {
  const { hash } = window.location;
  const requested =
    workspaceDestination(hash) ??
    workspaceDestination(
      new URLSearchParams(hash.split("?")[1] ?? "").get("returnTo")
    );
  place = requested && requested !== "#/" ? requested.slice(1) : null;
}
export const rememberedPlace = () => place;
export function forgetPlace() {
  place = null;
}

// "Sign in" inside the demo leaves it first; the first page then starts the
// real sign-in. A reload or a link never starts one.
let signInRequested = false;
export function requestSignIn() {
  signInRequested = true;
}
export function takeSignInRequest() {
  const requested = signInRequested;
  signInRequested = false;
  return requested;
}
