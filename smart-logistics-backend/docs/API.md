# Current API reference

See [current architecture and contract](CURRENT_PLATFORM.md) and [isolated commands/results](remediation/RESULTS.md). These paths are actual reachable source contracts; the older platform API design is archived.

All operational calls require a valid cookie/bearer session and provisioned workspace. The root Vercel frontend uses same-origin `/api` through its existing first-party proxy. Session cookie is HttpOnly, Secure in production, SameSite=None in production. Cookie mutations require an allowed Origin; do not bypass CSRF checks. API errors return JSON with an `error`; session expiry/revocation returns 401 and `SESSION_EXPIRED`. Unprovisioned accounts return 403; inaccessible stable IDs return 404.

| Method/path | Contract / access |
|---|---|
| POST `/api/auth/register` | `{email,password,name}`; password 12–128; no workspace automatically assigned |
| POST `/api/auth/login` | `{email,password}`; response `{user}`, HttpOnly cookie; no JWT response |
| GET `/api/auth/me` | Public user profile only |
| GET `/api/auth/session` | Verified session identity, role, workspace and explicit organization association; no password/hash |
| POST `/api/auth/logout` | Revoke presented session and clear cookie; await 204 |
| POST `/api/auth/request-reset` | `{email}`; neutral 202 recovery-request acknowledgement, no credential returned |
| POST `/api/auth/reset-password` | `{token,newPassword}`; one atomic consumption; generic invalid/expired/used response |
| POST `/api/auth/change-password/:id` | Current and new password; own account; revokes all account sessions |
| PATCH `/api/auth/profile/:id` | `{name}`; own account only |
| GET `/api/operations/shipments` | All four roles; bounded list contract below |
| GET `/api/operations/shipments/summary` | Same authorized filters, aggregate counts and original-promise metric definition |
| GET `/api/operations/shipments/:id` | Scoped numeric ID; snapshot and projection provenance |
| GET `/api/operations/shipments/:id/events` | Scoped event metadata, at most 100; no raw webhook payload |
| GET `/api/operations/shipments/:id/driver-assignment` | Administrators and engineers can read the current assignment and page through active workspace members using `offset`. |
| PUT `/api/operations/shipments/:id/driver-assignment` | Administrators and engineers send `Idempotency-Key` and `{driverId,expectedVersion}`. A `null` driver ID clears the assignment. |
| GET `/api/operations/shipments/:id/quotes` | Administrators and engineers read recorded provider quotes and the latest internal selection. Page using `offset`. |
| POST `/api/operations/shipments/:id/quotes` | Administrators and engineers send `Idempotency-Key` and `{action:"record",provider,reference,amount,currency,validThrough}` or `{action:"select",quoteId,expectedVersion}`. |
| GET `/api/operations/orders[/:id]` | Node numeric orders; admin/engineer/analyst; currency nullable |
| GET `/api/operations/reports/access` | admin/analyst export permission |
| GET `/api/operations/{shipments,orders}/export/report` | HTML, same filters, cap 10,000, escaped values and report metadata |
| GET `/api/operations/reviews` | Workspace cases, bounded limit/offset |
| GET `/api/operations/reviews/operators` | Permitted workspace operator list, admin/engineer |
| GET/POST `/api/operations/reviews/:id/actions` | Read history; write admin/engineer `{action,version,note?,assigneeId?}`; optimistic version, 409 on conflict |
| GET `/api/operations/notifications` | Latest 100 scoped review activities with per-user read state; in-app capability |
| POST `/api/operations/notifications/:id/read` | Persist own read state; no cross-workspace IDs |
| GET `/api/operations/integrations` | admin/engineer sanitized source registry, configuration flags and last receipt/observation; no connectivity claim |
| GET/POST `/api/telemetry` | Scoped bounded reads and role-controlled writes |
| POST `/api/integrations/logistics/:provider/events` | HMAC-signed contract v2; provider bound server-side to workspace |
| GET `/health`, `/ready`, `/version` | Sanitized revision/contract/schema identity; readiness checks schema/dependencies |
| GET `/supply-chain/api/v1/orders/:guid` | Separate .NET entity/envelope, organization from live session introspection |
| GET `/supply-chain/api/v1/orders/{suppliers,products}` | Bounded authorized relationship lists |
| POST `/supply-chain/api/v1/orders` | admin/engineer; `Idempotency-Key` required; `{supplierId,orderNumber,totalAmount}`; caller organization rejected; draft plus durable outbox |

Lists: `limit=1..500`, `offset=0..1000000`, literal `q` (max 200), exact `identifier`, `status` (including attention/active), shipment carrier/mode, `from`/`to` UTC creation dates, `sort=newest|tracking|eta`. Stable-ID `cursor` and `maxId` are available with newest sort; other sorts use bounded offset and maxId. Default no-pagination legacy contract remains a bounded array. Do not supply workspace/organization query identifiers. Dates and timestamps in responses are ISO UTC. Decimal amounts remain exact strings, not inferred currency values.

Webhook contract example (isolated sample, not a real provider request):

```json
{"eventId":"sample-delivery-1","eventType":"shipment.delivered","trackingNumber":"SAMPLE-10","status":"delivered","occurredAt":"2026-10-27T09:00:00Z","actualArrival":"2026-10-27T08:55:00Z"}
```

Sign the exact UTF-8 body using `sha256=HMAC_SHA256(secret, timestamp + "." + body)`, headers `x-imsop-timestamp` (epoch seconds within 300 seconds) and `x-imsop-signature`. Secrets are per connector alias, at least 32 characters. Events accept road/rail/air/sea/parcel/other, explicit route corrections and nullable optional evidence. See the reducer contract for tie, clear and delivery-correction semantics. Unknown fields are rejected.

Order `sent` means accepted by the configured transport, never fulfillment completed. Retry with identical key/content returns the same order; key reuse with changed content returns 409. The purchasing form uses only authorized existing suppliers and products; legacy orders without item evidence remain distinct.


## Completed purchasing, email and forecast workflows

Supply-chain paths retain the `/supply-chain` gateway prefix and first-party Vercel proxy. Purchase APIs require a provisioned .NET organization, and admin/engineer writes (analyst reads). `GET /supply-chain/api/v1/orders` returns the newest 50 scoped orders with offset paging; decimal totals are strings. `GET .../suppliers`, `.../products`, `.../warehouses` return scoped bounded catalog lists. `POST .../orders` accepts a strict DTO `{supplierId,orderNumber,currency,items:[{productId,quantity,unitPrice}]}` plus Idempotency-Key. Currency is supplied from the source, each quantity is 1–1,000,000, prices are positive decimals, and total is computed exactly. Product IDs must belong to the verified organization. Legacy total-only requests remain compatible and unknown currency stays null. Stable retries return the same order; content/key conflicts and duplicate organization order references return 409. Order+items+outbox commit together. New dispatch messages use contractVersion=3 with decimal strings, currency and items; old queued contractVersion=2 messages are preserved.

`GET .../orders/{guid}/items` checks order and product ownership. `POST .../orders/{guid}/receipts` accepts a separate Idempotency-Key and `{warehouseId,receivedAt,note,items:[{itemId,quantity}]}`. All receipt evidence, received quantities, warehouse inventory and order status update atomically. Retries do not double-stock; distinct concurrent requests cannot exceed ordered quantities. No received date is fabricated. Receipts are explicit operator observations, not supplier booking/fulfillment confirmations. Node numeric operational orders remain a separate source.

`GET/PUT /api/operations/notifications/preferences` reads/sets the current user's workspace preference (`{emailEnabled}`). Enabling requires server-enabled, configured delivery; opting out is always supported. Future review actions enqueue scoped opted-in recipients in the same database transaction. Current membership, disabled state and opt-out are checked again before bounded delivery. Sanitized integration status reports availability, never inbox delivery.

The implemented [forecast adapter contract](contracts/OPTIONAL_FORECAST_PROVIDER.md) describes source-observation import, bounded requests, strict response evidence and persisted scoped runs. It does not provision or invent an external model.

Tracking-event reads expose only the stored event metadata plus `position: {lat,lng} | null` and normalized `status | null` from that specific event. Raw provider payloads remain private. Missing locations are never carried forward into historical replay; workspace/provider/tracking boundaries and the bounded event page remain enforced.

Driver assignment is an internal dispatch record. New shipments and existing shipments with no assignment start at version zero. Every accepted change records the actor, version and timestamp, and retrying the same request does not append a second event. Concurrent edits require the caller to reload before retrying. Assignments cannot be changed after a shipment is delivered or cancelled. A disabled or departed member's name is withheld. Assignment grants no access and does not change provider tracking or delivery status.

Record a provider’s written quote with its reference and quoted currency. Submit the exact positive amount as a decimal string with up to four fractional digits. `validThrough` is a calendar date in UTC or `null`. Selection records the preferred quote and the responsible operator for internal review. An expired quote can be retained in the shipment’s records. Open current quotes are eligible for selection on active shipments. Each selection retains its actor, version and timestamp. Carrier bookings and payment remain separate workflows.

## Shared Onesa account sessions

`POST /api/auth/onesa/start` accepts optional `link` proof and `returnTo`, a
bounded local hash route such as `#/supply-chain/shipments/123/tracking`.
The browser-bound PKCE callback restores that destination; external, malformed
and authentication routes fall back to `#/`. The short-lived return cookie is
Secure, HttpOnly and host-only, and grants no record access.

A callback without a session returns to `#/login` with a fixed `onesa` reason:
`verify` (email address not confirmed yet), `denied` (no Logistics access, an
unconfirmed address more than five minutes after the password, or no decision),
`cancelled`, `link`, `restart` or `unavailable`. Identity's two exact refusal
sentences select `verify` and `denied`; the API never logs provider text or
places it in the address. The website must know a reason before the API sends
it, so release the website first when one is added.

Approved Portal product role `user` creates a local `user` with no workspace
membership. Existing issuer/subject accounts retain their local memberships and
roles; matching email alone never links an account. Central `admin` requires
`global_admin` plus MFA. Every authenticated request rechecks the central grant;
revocation or an administrator downgrade rejects an elevated local session.
An active central administrator's effective role is reflected by `/api/auth/me`.
