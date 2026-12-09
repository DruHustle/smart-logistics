import { isIP } from "node:net";
import type { Request } from "express";

const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

/**
 * Header that carries the visitor address when a trusted edge proxy sits in
 * front of the in-container gateway, for example `cf-connecting-ip` behind
 * the Cloudflare tunnel. Empty means no such proxy is declared.
 */
const clientIpHeader = () =>
  process.env.CLIENT_IP_HEADER?.trim().toLowerCase() ?? "";

/**
 * Address used to key per-client limits.
 *
 * The gateway reaches this API over loopback and replaces X-Forwarded-For with
 * its own peer, so `req.ip` is the same for every visitor in production. The
 * declared edge header is only honoured for loopback (gateway) requests and
 * only when it holds a single valid IP address; anything else falls back to
 * `req.ip`.
 */
export const clientAddress = (req: Request) => {
  const header = clientIpHeader();
  if (header && LOOPBACK.has(req.socket?.remoteAddress ?? "")) {
    const value = req.headers[header];
    const candidate = typeof value === "string" ? value.trim() : "";
    if (isIP(candidate)) return candidate;
  }
  return req.ip || "unknown";
};
