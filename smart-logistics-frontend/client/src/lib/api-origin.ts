import { isOpenDemo } from "./open-demo";
// All API clients share the same origin so authenticated requests stay first-party.
export function resolveApiOrigin(
  configured: string | undefined,
  production: boolean,
  basePath: string
): string {
  if (production && basePath === "/") return "";
  return (
    configured?.trim().replace(/\/+$/, "") ||
    (production
      ? "https://logistics-api.onesa.eu"
      : "http://localhost:3001")
  );
}
export const API_ORIGIN = resolveApiOrigin(
  import.meta.env.VITE_API_URL,
  import.meta.env.PROD,
  import.meta.env.BASE_URL
);

/**
 * The one door to the workspace API. The open demo has no account and no real
 * data, so nothing on its pages may send a request, whatever a page asks for.
 */
export async function workspaceFetch(
  path: string,
  init?: RequestInit
): Promise<Response> {
  if (isOpenDemo())
    throw new Error("The demo works with sample data only. Sign in to use your workspace.");
  return fetch(API_ORIGIN + path, init);
}
