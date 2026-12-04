import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import jwt from "jsonwebtoken";
import { authorizationUrl, configuredBrowserLogout, identityConfig, InactiveIdentity, liveIdentity, safeReturnPath } from "./services/onesaIdentity";

test("approved ordinary Portal identities are accepted without granting administration", async () => {
  const config = { issuer: "https://portal.example.test/api/v1/identity", client: "logistics-test-client", secret: "test-only", redirect: "https://logistics.example.test/api/auth/onesa/callback", origin: "https://logistics.example.test" };
  const now = Math.floor(Date.now() / 1000);
  let claims = { active: true, iss: config.issuer, aud: config.client, sub: "6518bd53-3f87-4b2f-bb52-b7df563da583", email: "ordinary@example.test", email_verified: true, name: "Synthetic member", exp: now + 600, auth_time: now - 2, amr: ["pwd"], onesa_roles: [] as string[], onesa_applications: ["logistics"], onesa_product_roles: { logistics: "user" } };
  const original = globalThis.fetch;
  globalThis.fetch = async () => Response.json(claims);
  try {
    assert.equal((await liveIdentity(config, "synthetic-token")).onesa_product_roles.logistics, "user");
    claims = { ...claims, onesa_product_roles: { logistics: "admin" } };
    await assert.rejects(liveIdentity(config, "synthetic-token"), InactiveIdentity);
    claims = { ...claims, onesa_roles: ["global_admin"] };
    await assert.rejects(liveIdentity(config, "synthetic-token"), InactiveIdentity);
    claims = { ...claims, amr: ["pwd", "otp"] };
    assert.equal((await liveIdentity(config, "synthetic-token")).onesa_product_roles.logistics, "admin");
    claims = { ...claims, onesa_roles: [], onesa_product_roles: { logistics: "administrator" }, amr: ["pwd"] };
    await assert.rejects(liveIdentity(config, "synthetic-token"), InactiveIdentity);
    claims = { ...claims, amr: ["pwd", "otp"] };
    assert.equal((await liveIdentity(config, "synthetic-token")).onesa_product_roles.logistics, "admin");
    for (const change of [{ active: false }, { exp: now - 1 }, { exp: now + 86430 }, { onesa_applications: [] }, { sub: "invalid" }, { aud: "different-client" }, { iss: "https://other.example" }, { email_verified: false }]) {
      const valid = claims;
      claims = { ...claims, ...change };
      await assert.rejects(liveIdentity(config, "synthetic-token"), InactiveIdentity);
      claims = valid;
    }
  } finally { globalThis.fetch = original; }
});

test("Onesa returns keep local shipment destinations and reject external or credential destinations", () => {
  assert.equal(safeReturnPath("#/supply-chain/shipments/123/tracking?view=events"), "#/supply-chain/shipments/123/tracking?view=events");
  for (const value of [undefined, "https://evil.example", "//evil.example", "#//evil.example", "#/\\evil.example", "#/login?token=secret", "#/register", "#/reset-password", "#/forgot-password", "#/\nLocation:evil", "#/" + "x".repeat(2048)]) assert.equal(safeReturnPath(value), "#/");
});

test("managed stage identity stays isolated from production sign-in, stored identities and logout", async () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const productionIssuer = "https://auth.onesa.eu/";
  const stagingIssuer = "https://fixture-identity-staging.onesa.eu/";
  const stagingOrigin = "https://logistics-staging.onesa.eu";
  const productionOrigin = "https://logistics.onesa.eu";
  const client = "synthetic-logistics-client";
  const audience = "https://synthetic-logistics.example.test";
  const subject = "6518bd53-3f87-4b2f-bb52-b7df563da583";
  const setup = {
    ONESA_IDENTITY_ENABLED: "true",
    ONESA_IDENTITY_DIRECT_SIGNUP: "false",
    ONESA_IDENTITY_ENVIRONMENT: "staging",
    ONESA_IDENTITY_MODE: "managed",
    ONESA_IDENTITY_ISSUER: stagingIssuer,
    ONESA_IDENTITY_CLIENT_ID: client,
    ONESA_IDENTITY_CLIENT_SECRET: "s".repeat(48),
    ONESA_IDENTITY_REDIRECT_URI: stagingOrigin + "/api/auth/onesa/callback",
    ONESA_IDENTITY_WEB_LOGOUT_RETURN_URL: stagingOrigin + "/",
    ONESA_IDENTITY_AUDIENCE: audience,
    ONESA_IDENTITY_JWKS: JSON.stringify({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: "fixture" }] }),
    ONESA_IDENTITY_JWKS_EXPIRES_AT: String(Math.floor(Date.now() / 1000) + 600),
    CORS_ALLOWED_ORIGINS: stagingOrigin,
  };
  const previous = Object.fromEntries(Object.keys(setup).map(key => [key, process.env[key]]));
  const token = (issuer: string) => jwt.sign({
    "https://onesa.eu/claims/user_id": subject,
    "https://onesa.eu/claims/products": ["logistics"],
    "https://onesa.eu/claims/roles": ["user"],
    azp: client,
  }, privateKey, { algorithm: "RS256", keyid: "fixture", issuer, audience, subject: "synthetic", expiresIn: 180 });

  try {
    Object.assign(process.env, setup);
    const staged = identityConfig();
    assert.ok(staged);
    assert.equal(staged.issuer, stagingIssuer);
    assert.equal(staged.signup, false);
    assert.equal(new URL(authorizationUrl(staged, "fixture-state", "fixture-verifier")).searchParams.has("screen_hint"), false);
    process.env.ONESA_IDENTITY_DIRECT_SIGNUP = "true";
    const stagedSignup = identityConfig();
    assert.ok(stagedSignup?.signup);
    const signupUrl = new URL(authorizationUrl(stagedSignup, "fixture-state", "fixture-verifier", true));
    assert.equal(signupUrl.origin, new URL(stagingIssuer).origin);
    assert.equal(signupUrl.searchParams.get("screen_hint"), "signup");
    assert.equal(signupUrl.searchParams.get("redirect_uri"), staged.redirect);
    Object.assign(process.env, setup);
    assert.equal((await liveIdentity(staged, token(stagingIssuer))).iss, stagingIssuer);
    assert.throws(() => liveIdentity(staged, token(productionIssuer)), InactiveIdentity);
    assert.equal(new URL(configuredBrowserLogout(stagingIssuer)!).origin, new URL(stagingIssuer).origin);
    assert.equal(configuredBrowserLogout(productionIssuer), null);

    for (const differences of [
      { ONESA_IDENTITY_ISSUER: productionIssuer },
      { ONESA_IDENTITY_ISSUER: "https://fixture-identity-staging.example.test/" },
      { ONESA_IDENTITY_ISSUER: "https://fixture-identity-staging.onesa.eu:8443/" },
      { ONESA_IDENTITY_ISSUER: "https://logistics-api-staging.onesa.eu/" },
      { ONESA_IDENTITY_MODE: "portal" },
      { CORS_ALLOWED_ORIGINS: stagingOrigin + "," + productionOrigin },
      { CORS_ALLOWED_ORIGINS: productionOrigin, ONESA_IDENTITY_REDIRECT_URI: productionOrigin + "/api/auth/onesa/callback" },
      { ONESA_IDENTITY_ENVIRONMENT: "production" },
    ]) {
      Object.assign(process.env, setup, differences);
      assert.throws(() => identityConfig());
    }

    Object.assign(process.env, setup, {
      ONESA_IDENTITY_ENVIRONMENT: "production",
      ONESA_IDENTITY_ISSUER: productionIssuer,
      ONESA_IDENTITY_REDIRECT_URI: productionOrigin + "/api/auth/onesa/callback",
      ONESA_IDENTITY_WEB_LOGOUT_RETURN_URL: productionOrigin + "/",
      CORS_ALLOWED_ORIGINS: productionOrigin,
    });
    const production = identityConfig();
    assert.ok(production);
    assert.equal((await liveIdentity(production, token(productionIssuer))).iss, "https://portal.onesa.eu/api/v1/identity");
    assert.throws(() => liveIdentity(production, token(stagingIssuer)), InactiveIdentity);
    assert.equal(configuredBrowserLogout(stagingIssuer), null);
    assert.equal(new URL(configuredBrowserLogout(productionIssuer)!).origin, new URL(productionIssuer).origin);
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
