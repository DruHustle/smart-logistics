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

// "Sign in" inside the demo leaves it first; the first page then starts the
// real sign-in. Kept in memory only, so a reload or a link never starts one.
let signInRequested = false;
export function requestSignIn() {
  signInRequested = true;
}
export function takeSignInRequest() {
  const requested = signInRequested;
  signInRequested = false;
  return requested;
}
