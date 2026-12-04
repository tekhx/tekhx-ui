/* Where the CLI keeps things.
 *
 *   <project>/tekhx-ui.json         the project's settings + what is installed (commit it)
 *   ~/.config/tekhx-ui/auth.json    the license key and this machine's activation (0600, never in a project)
 */
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, hostname, userInfo } from "node:os";
import { dirname, join, resolve } from "node:path";
import { CONFIG_FILE } from "./constants.mjs";

export const sha256 = (data) => createHash("sha256").update(data).digest("hex");

/** Nearest folder at or above `cwd` with a package.json. */
export function findProjectRoot(cwd) {
  let dir = resolve(cwd);
  for (;;) {
    if (existsSync(join(dir, "package.json"))) return dir;
    const up = dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

export function readProjectConfig(root) {
  const p = join(root, CONFIG_FILE);
  if (!existsSync(p)) return null;
  let cfg;
  try {
    cfg = JSON.parse(readFileSync(p, "utf8"));
  } catch (e) {
    throw new UserError(`${CONFIG_FILE} is not valid JSON (${e.message}). Fix it or delete it and run \`npx tekhx-ui init\`.`);
  }
  cfg.installed ??= {};
  return cfg;
}

export function writeProjectConfig(root, cfg) {
  const ordered = { $schema: cfg.$schema, dir: cfg.dir, html: cfg.html, registry: cfg.registry, proRegistry: cfg.proRegistry, version: cfg.version, installed: sortKeys(cfg.installed ?? {}) };
  if (!ordered.$schema) delete ordered.$schema;
  /* `html: true` — a plain-HTML project (`init --html`): `add` installs the HTML version of each component. */
  if (!ordered.html) delete ordered.html;
  writeFileSync(join(root, CONFIG_FILE), JSON.stringify(ordered, null, 2) + "\n");
}

const sortKeys = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));

/** ~/.config/tekhx-ui (XDG_CONFIG_HOME when the OS sets it; %APPDATA% on Windows). */
export function userConfigDir(env = process.env) {
  if (env.XDG_CONFIG_HOME) return join(env.XDG_CONFIG_HOME, "tekhx-ui");
  if (process.platform === "win32" && env.APPDATA) return join(env.APPDATA, "tekhx-ui");
  return join(homedir(), ".config", "tekhx-ui");
}

export function readAuth(dir) {
  const p = join(dir, "auth.json");
  if (!existsSync(p)) return null;
  try {
    const a = JSON.parse(readFileSync(p, "utf8"));
    return typeof a.key === "string" && a.key ? a : null;
  } catch {
    return null;
  }
}

export function writeAuth(dir, auth) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const p = join(dir, "auth.json");
  writeFileSync(p, JSON.stringify(auth, null, 2) + "\n", { mode: 0o600 });
  /* writeFileSync's mode only applies on create; an older file keeps its bits. */
  chmodSync(p, 0o600);
  return p;
}

export function clearAuth(dir) {
  rmSync(join(dir, "auth.json"), { force: true });
}

/** A stable, anonymous id for this machine + user: what an activation is named after.
 *  Only the hash leaves the machine. */
export function machineId() {
  let user = "";
  try {
    user = userInfo().username;
  } catch {
    /* no passwd entry (some containers) */
  }
  return sha256(`tekhx-ui\0${hostname()}\0${user}\0${process.platform}\0${homedir()}`).slice(0, 24);
}

export const maskKey = (key) => (key.length <= 8 ? "••••" : `${key.slice(0, 4)}…${key.slice(-4)}`);

/** An error whose message is meant for the user as is (no stack). */
export class UserError extends Error {
  constructor(message, { hint, code } = {}) {
    super(message);
    this.hint = hint;
    this.code = code;
  }
}
