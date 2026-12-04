/* Talking to the registries. Free items are static JSON; pro items come from the
   Tekhx API, which checks the license key with Polar first. Every failure becomes
   a UserError that says what happened and what to do. */
import { ACTIVATION_HEADER, CLI_VERSION, PRICING_URL } from "./constants.mjs";
import { UserError } from "./store.mjs";

const trimSlash = (u) => u.replace(/\/+$/, "");

/** The pro registry's error codes → what the user reads. */
export const LICENSE_MESSAGES = {
  missing_key: () => new UserError("This needs a Tekhx UI Pro license key.", { hint: `Get a license at ${PRICING_URL}, then run \`npx tekhx-ui login <key>\`.`, code: "missing_key" }),
  invalid_key: () => new UserError("That license key was not recognised.", { hint: "Check it against the email from Polar (copy the whole key), then run `npx tekhx-ui login <key>` again. A refunded key stops working.", code: "invalid_key" }),
  revoked_key: () => new UserError("This license key has been revoked or disabled.", { hint: `Keys are disabled after a refund or chargeback. If you think this is a mistake, write to support@tekhx.com. New license: ${PRICING_URL}`, code: "revoked_key" }),
  expired_key: () => new UserError("This license key has expired.", { hint: `Renew or buy a new license at ${PRICING_URL}, then \`npx tekhx-ui login <key>\`.`, code: "expired_key" }),
  activation_limit: () => new UserError("This license key is already active on as many machines as your plan allows.", { hint: "Run `npx tekhx-ui logout` on a machine you no longer use (or deactivate it in Polar's customer portal), then log in here again. Need more seats? Upgrade your plan at " + PRICING_URL, code: "activation_limit" }),
  activation_required: () => new UserError("This machine is not activated for your license.", { hint: "Run `npx tekhx-ui login <key>` on this machine.", code: "activation_required" }),
  license_unavailable: () => new UserError("The license server could not be reached just now.", { hint: "Try again in a minute. Free components still install.", code: "license_unavailable" }),
  license_busy: () => new UserError("The license server is busy right now.", { hint: "Nothing is wrong with your key. Try again in a minute. Free components still install.", code: "license_busy" }),
  not_configured: () => new UserError("Tekhx UI Pro downloads aren't open yet.", { hint: "Your key is fine — try again later, or write to support@tekhx.com. Free components still install.", code: "not_configured" }),
};

function networkError(url, err) {
  let host = url;
  try {
    host = new URL(url).host;
  } catch {
    /* keep the raw url */
  }
  const cause = err?.cause?.code ?? err?.code ?? err?.name;
  return new UserError(`Could not reach ${host}${cause ? ` (${cause})` : ""}.`, { hint: "Check your internet connection (or the --registry address) and try again.", code: "network" });
}

async function request(url, init = {}) {
  let res;
  try {
    res = await fetch(url, { ...init, headers: { "user-agent": `tekhx-ui-cli/${CLI_VERSION}`, accept: "application/json", ...(init.headers ?? {}) }, signal: AbortSignal.timeout(20000) });
  } catch (err) {
    throw networkError(url, err);
  }
  let body = null;
  const text = await res.text();
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  return { res, body };
}

/* ── Free registry ── */

export async function fetchIndex(registry) {
  const url = `${trimSlash(registry)}/index.json`;
  const { res, body } = await request(url);
  if (!res.ok || !body?.items) throw new UserError(`The registry at ${registry} did not answer with a component list (HTTP ${res.status}).`, { hint: "Check the `registry` address in tekhx-ui.json.", code: "registry" });
  return body;
}

export async function fetchFreeItem(registry, name) {
  const url = `${trimSlash(registry)}/${encodeURIComponent(name)}.json`;
  const { res, body } = await request(url);
  if (!res.ok || !body?.files) throw new UserError(`Could not download "${name}" from ${registry} (HTTP ${res.status}).`, { code: "registry" });
  return body;
}

export async function fetchDocs(registry, name) {
  const { res, body } = await request(`${trimSlash(registry)}/docs/${encodeURIComponent(name)}.json`);
  if (!res.ok || !body) throw new UserError(`No docs for "${name}" (HTTP ${res.status}).`, { code: "registry" });
  return body;
}

/* ── Pro registry (tekhx.com API: { success, message, data }) ── */

function proHeaders(auth) {
  const h = {};
  if (auth?.key) h.authorization = `Bearer ${auth.key}`;
  if (auth?.activationId) h[ACTIVATION_HEADER] = auth.activationId;
  return h;
}

function proError(res, body) {
  const code = body?.data?.code;
  if (code === "not_entitled") {
    const name = { kit: "Tekhx UI", icons: "Tekhx Icons" }[body.data.product] ?? "current";
    const err = new UserError(`Your ${name} licence doesn't include ${body.data.item ?? "this item"} — the full kit does: ${PRICING_URL}`, { code });
    err.product = body.data.product;
    return err;
  }
  if (code && LICENSE_MESSAGES[code]) return LICENSE_MESSAGES[code]();
  if (res.status === 401) return LICENSE_MESSAGES.invalid_key();
  if (res.status >= 500) return LICENSE_MESSAGES.license_unavailable();
  return new UserError(body?.message ?? `The license server answered HTTP ${res.status}.`, { code: code ?? "pro_registry" });
}

async function pro(proRegistry, path, auth, init = {}) {
  const { res, body } = await request(`${trimSlash(proRegistry)}${path}`, { ...init, headers: { ...proHeaders(auth), ...(init.headers ?? {}) } });
  if (!res.ok || body?.success === false) throw proError(res, body);
  return body?.data ?? body;
}

export async function fetchProItem(proRegistry, name, auth) {
  if (!auth?.key) throw LICENSE_MESSAGES.missing_key();
  const item = await pro(proRegistry, `/files/${encodeURIComponent(name)}`, auth);
  if (!item?.files) throw new UserError(`The license server sent no files for "${name}".`, { code: "pro_registry" });
  return item;
}

export const whoami = (proRegistry, auth) => pro(proRegistry, "/whoami", auth);

export const activate = (proRegistry, key, label) =>
  pro(proRegistry, "/activate", { key }, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ label }) });

export const deactivate = (proRegistry, auth) =>
  pro(proRegistry, "/deactivate", auth, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({}) });
