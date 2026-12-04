/* The CLI against a fake registry: a free static registry and a pro API that
   answers like the tekhx.com route (license codes, Bearer key, activation header). */
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { run, parseArgs } from "../src/main.mjs";
import { colorEnabled } from "../src/ui.mjs";
import { unifiedDiff } from "../src/diff.mjs";
import { resolveClosure, safeTarget, suggest } from "../src/install.mjs";

const sha = (s) => createHash("sha256").update(s).digest("hex");
const file = (path, content) => ({ path, content, hash: sha(content) });
const item = (name, type, tier, files, dependsOn = { components: [], lib: [] }, extra = {}) => ({
  name, type, tier, title: name, description: `${name} description`, version: "0.1.0", dependsOn, css: files.filter((f) => f.path.endsWith(".css")).map((f) => f.path),
  files, hash: sha(files.map((f) => f.hash).join()), ...extra,
});

const ITEMS = [
  item("base", "base", "free", [file("styles/tokens.css", ":root{--tx-accent:#32606c}\n"), { path: "fonts/Sans.woff2", encoding: "base64", content: Buffer.from([0, 1, 2, 3]).toString("base64"), hash: sha(Buffer.from([0, 1, 2, 3])) }]),
  item("lib-cn", "lib", "free", [file("lib/cn.ts", "export const cn = (...a: string[]) => a.join(' ');\n")]),
  item("lib-print", "lib", "pro", [file("lib/print.ts", "export const print = () => 1;\n")], undefined, { products: ["kit"] }),
  item("button", "component", "free", [file("components/button/button.tsx", "import { cn } from '../../lib/cn';\nexport const Button = () => cn('a');\n"), file("components/button/button.css", ".tx-button{}\n"), file("components/button/index.ts", "export * from './button';\n")], { components: [], lib: ["cn"] }, { exports: ["Button"] }),
  item("icon", "component", "free", [file("components/icon/icon.tsx", "export const Icon = 1;\n"), file("components/icon/glyphs.ts", "core\n"), file("components/icon/index.ts", "export * from './icon';\n")], undefined, { exports: ["Icon"] }),
  item("icons", "component", "pro", [file("components/icon/glyphs.ts", "full\n")], { components: ["icon"], lib: [] }, { products: ["kit", "icons"], overrides: ["icon"] }),
  item("data-grid", "component", "pro", [file("components/data-grid/data-grid.tsx", "export const DataGrid = 1;\n"), file("components/data-grid/data-grid.css", ".tx-grid{}\n"), file("components/data-grid/index.ts", "export * from './data-grid';\n")], { components: ["button"], lib: ["print"] }, { exports: ["DataGrid"], products: ["kit"] }),
  item("evil", "component", "free", [file("../../escape.txt", "nope")]),
  /* The HTML version: the same CSS, a behaviour script, the markup; free and Pro as in React. */
  item("html-base", "html", "free", [file("html/js/core.js", "export const start = () => 1;\n"), file("html/tekhx-html.css", "@layer tx.html{}\n")], { components: ["base"], lib: [] }),
  item("html-button", "html", "free", [file("components/button/button.css", ".tx-button{}\n"), file("html/snippets/button/variants.html", "<button class=\"tx-button\">Save</button>\n")], { components: ["html-base"], lib: [] }),
  item("html-data-grid", "html", "pro", [file("components/data-grid/data-grid.css", ".tx-grid{}\n"), file("html/js/data-table.js", "export const dataTable = 1;\n"), file("html/snippets/data-grid/basic.html", "<div class=\"tx-grid\"></div>\n")], { components: ["html-base", "html-button"], lib: [] }, { products: ["kit"] }),
];
const INDEX = {
  name: "tekhx-ui", version: "0.1.0", layerStatement: "@layer tx.tokens, tx.base, tx.components, tx.look;",
  cssOrder: ["styles/tokens.css", "components/data-grid/data-grid.css", "components/button/button.css"],
  items: ITEMS.map(({ files, ...rest }) => ({ ...rest, files: files.map((f) => f.path) })),
};
const KEYS = { "KEY-ICONS": "ok", "KEY-VALID": "ok", "KEY-REVOKED": "revoked_key", "KEY-FULL": "activation_limit", "KEY-EXPIRED": "expired_key", "KEY-BUSY": "license_busy", "KEY-OFF": "not_configured" };
const STATUS = { license_busy: 503, not_configured: 503 };

let server;
let base;
const seen = [];
beforeAll(async () => {
  server = createServer((req, res) => {
    const send = (status, body) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
    const url = new URL(req.url, "http://x");
    seen.push({ path: url.pathname, auth: req.headers.authorization, activation: req.headers["x-tekhx-activation"] });
    if (url.pathname === "/r/index.json") return send(200, INDEX);
    const free = url.pathname.match(/^\/r\/([a-z0-9-]+)\.json$/);
    if (free) { const it = ITEMS.find((i) => i.name === free[1] && i.tier === "free"); return it ? send(200, it) : send(404, {}); }
    if (url.pathname.startsWith("/pro/")) {
      const key = (req.headers.authorization ?? "").replace(/^Bearer /, "");
      if (!key) return send(401, { success: false, message: "key", data: { code: "missing_key" } });
      const verdict = KEYS[key];
      if (!verdict) return send(401, { success: false, message: "bad", data: { code: "invalid_key" } });
      if (verdict !== "ok") return send(STATUS[verdict] ?? 403, { success: false, message: verdict, data: { code: verdict } });
      const product = key === "KEY-ICONS" ? "icons" : "kit";
      const license = { product, customer: { email: "buyer@example.com", name: "Buyer" }, displayKey: "****-LID", status: "granted", limitActivations: 3, expiresAt: null };
      if (url.pathname === "/pro/activate") return send(200, { success: true, message: "ok", data: { activationId: "act-1", license } });
      if (url.pathname === "/pro/deactivate") return send(200, { success: true, message: "ok", data: null });
      if (req.headers["x-tekhx-activation"] !== "act-1") return send(403, { success: false, message: "act", data: { code: "activation_required" } });
      if (url.pathname === "/pro/whoami") return send(200, { success: true, message: "ok", data: license });
      const m = url.pathname.match(/^\/pro\/files\/([a-z0-9-]+)$/);
      const it = m && ITEMS.find((i) => i.name === m[1] && i.tier === "pro");
      if (it && !(it.products ?? ["kit"]).includes(product)) return send(403, { success: false, message: "no", data: { code: "not_entitled", product, item: it.name } });
      return it ? send(200, { success: true, message: "ok", data: it }) : send(404, { success: false, message: "nf", data: { code: "not_found" } });
    }
    send(404, {});
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(() => new Promise((r) => server.close(r)));

let project;
let configDir;
let lines;
function io(extra = {}) {
  return { cwd: project, env: {}, interactive: false, color: false, configDir, out: (s) => lines.push(s), err: (s) => lines.push(s), ask: async () => "", ...extra };
}
const cli = (args, extra) => run([...args, "--registry", `${base}/r`, "--pro-registry", `${base}/pro`], io(extra));
const text = () => lines.join("\n");
const read = (p) => readFileSync(join(project, p), "utf8");

beforeEach(() => {
  project = mkdtempSync(join(tmpdir(), "tekhx-cli-"));
  configDir = mkdtempSync(join(tmpdir(), "tekhx-cfg-"));
  writeFileSync(join(project, "package.json"), JSON.stringify({ dependencies: { react: "^19.0.0" } }));
  writeFileSync(join(project, "tsconfig.json"), "{}");
  lines = [];
});

describe("init", () => {
  it("writes tekhx-ui.json, the base files and the generated css + barrel", async () => {
    expect(await cli(["init", "--yes"])).toBe(0);
    const cfg = JSON.parse(read("tekhx-ui.json"));
    expect(cfg.dir).toBe("tekhx-ui");
    expect(cfg.registry).toBe(`${base}/r`);
    expect(Object.keys(cfg.installed)).toEqual(["base"]);
    expect(read("tekhx-ui/styles/tokens.css")).toContain("--tx-accent");
    expect([...readFileSync(join(project, "tekhx-ui/fonts/Sans.woff2"))]).toEqual([0, 1, 2, 3]);
    expect(read("tekhx-ui/tekhx-ui.css")).toMatch(/@layer tx\.tokens[^\n]*\n\n@import "\.\/styles\/tokens\.css";/);
    expect(text()).toContain('import "./tekhx-ui/tekhx-ui.css"');
  });

  it("puts components under src/ when the project has one", async () => {
    const { mkdirSync } = await import("node:fs");
    mkdirSync(join(project, "src"));
    writeFileSync(join(project, "src/main.tsx"), "");
    await cli(["init", "--yes"]);
    expect(JSON.parse(read("tekhx-ui.json")).dir).toBe("src/tekhx-ui");
    expect(text()).toContain('in src/main.tsx:  import "./tekhx-ui/tekhx-ui.css";');
  });

  it("refuses outside a project", async () => {
    const empty = mkdtempSync(join(tmpdir(), "tekhx-empty-"));
    expect(await run(["init", "--yes"], io({ cwd: empty }))).toBe(1);
    expect(text()).toContain("No package.json");
  });
});

describe("add", () => {
  beforeEach(async () => { await cli(["init", "--yes"]); lines = []; });

  it("needs init first", async () => {
    const other = mkdtempSync(join(tmpdir(), "tekhx-noinit-"));
    writeFileSync(join(other, "package.json"), "{}");
    expect(await run(["add", "button", "--registry", `${base}/r`], io({ cwd: other }))).toBe(1);
    expect(text()).toContain("npx tekhx-ui init");
  });

  it("installs a free component with its lib helpers and updates the css + barrel", async () => {
    expect(await cli(["add", "button"])).toBe(0);
    expect(read("tekhx-ui/components/button/button.tsx")).toContain("../../lib/cn");
    expect(read("tekhx-ui/lib/cn.ts")).toContain("export const cn");
    expect(read("tekhx-ui/tekhx-ui.css")).toContain('@import "./components/button/button.css";');
    expect(read("tekhx-ui/index.ts")).toContain('export * from "./components/button";');
    expect(read("tekhx-ui/index.ts")).toContain('export * from "./lib/cn";');
    expect(text()).toContain("Added button");
  });

  it("says when it is already up to date", async () => {
    await cli(["add", "button"]);
    lines = [];
    expect(await cli(["add", "button"])).toBe(0);
    expect(text()).toContain("already installed and up to date");
  });

  it("suggests a name on a typo", async () => {
    expect(await cli(["add", "buton"])).toBe(1);
    expect(text()).toContain('did you mean "button"');
  });

  it("refuses a Pro component without a key, names it, and writes nothing", async () => {
    expect(await cli(["add", "button", "data-grid"])).toBe(1);
    expect(text()).toContain('"data-grid" is a Pro component — get a license at https://ui.tekhx.com/pricing, then `npx tekhx-ui login <key>`.');
    expect(text()).toContain("npx tekhx-ui add button");
    expect(existsSync(join(project, "tekhx-ui/components/button"))).toBe(false);
  });

  it("installs Pro with a key: Bearer + activation header, dependencies and pro lib included", async () => {
    expect(await cli(["login", "KEY-VALID"])).toBe(0);
    seen.length = 0;
    expect(await cli(["add", "data-grid"])).toBe(0);
    const proCalls = seen.filter((s) => s.path.startsWith("/pro/files/"));
    expect(proCalls.map((s) => s.path).sort()).toEqual(["/pro/files/data-grid", "/pro/files/lib-print"]);
    expect(proCalls.every((s) => s.auth === "Bearer KEY-VALID" && s.activation === "act-1")).toBe(true);
    expect(read("tekhx-ui/components/data-grid/data-grid.tsx")).toContain("DataGrid");
    expect(read("tekhx-ui/components/button/button.tsx")).toContain("Button");
    expect(read("tekhx-ui/lib/print.ts")).toContain("print");
    /* cascade order from the registry, not install order */
    const css = read("tekhx-ui/tekhx-ui.css");
    expect(css.indexOf("data-grid.css")).toBeLessThan(css.indexOf("button.css"));
  });

  it("an icons-only key installs the icon set but is refused the kit, by the CLI and by the server", async () => {
    expect(await cli(["login", "KEY-ICONS"])).toBe(0);
    expect(text()).toContain("Tekhx Icons unlocked");
    lines = [];
    expect(await cli(["add", "icons"])).toBe(0);
    expect(read("tekhx-ui/components/icon/glyphs.ts")).toBe("full\n");
    /* re-adding the free Icon never puts the core glyphs back over the full set */
    expect(await cli(["add", "icon", "--overwrite"])).toBe(0);
    expect(read("tekhx-ui/components/icon/glyphs.ts")).toBe("full\n");
    lines = [];
    expect(await cli(["add", "data-grid"])).toBe(1);
    expect(text()).toContain("Your Tekhx Icons licence doesn't include data-grid — the full kit does: https://ui.tekhx.com/pricing");
    expect(existsSync(join(project, "tekhx-ui/components/data-grid"))).toBe(false);
    /* without the product cached locally, the server's 403 says the same */
    const authFile = join(configDir, "auth.json");
    const a = JSON.parse(readFileSync(authFile, "utf8"));
    delete a.product;
    writeFileSync(authFile, JSON.stringify(a));
    lines = [];
    expect(await cli(["add", "data-grid"])).toBe(1);
    expect(text()).toContain("Your Tekhx Icons licence doesn't include data-grid — the full kit does");
  });

  it("a kit key installs the kit and the icons", async () => {
    await cli(["login", "KEY-VALID"]);
    expect(await cli(["add", "data-grid", "icons"])).toBe(0);
    expect(read("tekhx-ui/components/icon/glyphs.ts")).toBe("full\n");
    expect(read("tekhx-ui/index.ts")).not.toContain("components/icons");
  });

  it("keeps a file you changed unless --overwrite", async () => {
    await cli(["add", "button"]);
    const p = join(project, "tekhx-ui/components/button/button.tsx");
    writeFileSync(p, "// mine\n");
    /* the registry moved on: pretend by forgetting the recorded hash for the item */
    const cfg = JSON.parse(read("tekhx-ui.json"));
    cfg.installed.button.hash = "old";
    writeFileSync(join(project, "tekhx-ui.json"), JSON.stringify(cfg));
    lines = [];
    expect(await cli(["add", "button", "--yes"])).toBe(0);
    expect(readFileSync(p, "utf8")).toBe("// mine\n");
    expect(text()).toContain("Kept your version of tekhx-ui/components/button/button.tsx");
    lines = [];
    expect(await cli(["add", "button", "--overwrite"])).toBe(0);
    expect(readFileSync(p, "utf8")).toContain("export const Button");
  });

  it("asks before replacing a changed file when interactive", async () => {
    await cli(["add", "button"]);
    const p = join(project, "tekhx-ui/components/button/button.tsx");
    writeFileSync(p, "// mine\n");
    const cfg = JSON.parse(read("tekhx-ui.json"));
    cfg.installed.button.hash = "old";
    writeFileSync(join(project, "tekhx-ui.json"), JSON.stringify(cfg));
    const asked = [];
    expect(await cli(["add", "button"], { interactive: true, ask: async (q) => { asked.push(q); return "y"; } })).toBe(0);
    expect(asked[0]).toContain("was changed locally");
    expect(readFileSync(p, "utf8")).toContain("export const Button");
  });

  it("refuses a registry path that escapes the install folder", async () => {
    expect(await cli(["add", "evil"])).toBe(1);
    expect(text()).toContain("outside the install folder");
    expect(() => safeTarget("/x", "a/../../b")).toThrow();
  });
});

describe("license", () => {
  beforeEach(async () => { await cli(["init", "--yes"]); lines = []; });

  it("login stores the key 0600 in the user config dir, never in the project", async () => {
    expect(await cli(["login", "KEY-VALID"])).toBe(0);
    const p = join(configDir, "auth.json");
    expect(statSync(p).mode & 0o777).toBe(0o600);
    expect(JSON.parse(readFileSync(p, "utf8"))).toMatchObject({ key: "KEY-VALID", activationId: "act-1" });
    expect(read("tekhx-ui.json")).not.toContain("KEY-VALID");
    expect(text()).toContain("buyer@example.com");
    expect(text()).not.toContain("KEY-VALID");
  });

  it.each([
    ["KEY-REVOKED", "revoked or disabled"],
    ["KEY-FULL", "already active on as many machines as your plan allows"],
    ["KEY-EXPIRED", "has expired"],
    ["KEY-NOPE", "was not recognised"],
  ])("login %s fails clearly and saves nothing", async (key, message) => {
    expect(await cli(["login", key])).toBe(1);
    expect(text()).toContain(message);
    expect(existsSync(join(configDir, "auth.json"))).toBe(false);
  });

  it("a key revoked after login stops pro installs with the revoked message", async () => {
    await cli(["login", "KEY-VALID"]);
    writeFileSync(join(configDir, "auth.json"), JSON.stringify({ key: "KEY-REVOKED", activationId: "act-1", proRegistry: `${base}/pro` }));
    lines = [];
    expect(await cli(["add", "data-grid"])).toBe(1);
    expect(text()).toContain("revoked or disabled");
  });

  it("network down is said plainly", async () => {
    const dead = "http://127.0.0.1:9";
    expect(await run(["login", "KEY-VALID", "--pro-registry", dead], io())).toBe(1);
    expect(text()).toContain("Could not reach 127.0.0.1:9");
    expect(text()).toContain("internet connection");
  });

  it("whoami and logout", async () => {
    await cli(["login", "KEY-VALID"]);
    lines = [];
    expect(await cli(["whoami"])).toBe(0);
    expect(text()).toContain("Buyer <buyer@example.com>");
    seen.length = 0;
    expect(await cli(["logout"])).toBe(0);
    expect(seen.some((s) => s.path === "/pro/deactivate" && s.activation === "act-1")).toBe(true);
    expect(existsSync(join(configDir, "auth.json"))).toBe(false);
    lines = [];
    expect(await cli(["whoami"])).toBe(1);
    expect(text()).toContain("license");
  });

  it("Polar busy (503 license_busy) says busy and retry, never 'could not be reached'", async () => {
    await cli(["init", "--yes"]);
    writeFileSync(join(configDir, "auth.json"), JSON.stringify({ key: "KEY-BUSY", activationId: "act-1", proRegistry: `${base}/pro` }));
    lines = [];
    expect(await cli(["add", "data-grid"])).toBe(1);
    expect(text()).toContain("busy");
    expect(text()).toContain("Try again in a minute");
    expect(text()).not.toContain("could not be reached");
  });

  it("licensing not configured on the server (503 not_configured) is said as such", async () => {
    await cli(["init", "--yes"]);
    writeFileSync(join(configDir, "auth.json"), JSON.stringify({ key: "KEY-OFF", activationId: "act-1", proRegistry: `${base}/pro` }));
    lines = [];
    expect(await cli(["add", "data-grid"])).toBe(1);
    expect(text()).toContain("aren't open yet");
  });

  it("login while the server is busy keeps the saved activation and spends no new seat", async () => {
    writeFileSync(join(configDir, "auth.json"), JSON.stringify({ key: "KEY-BUSY", activationId: "act-1", proRegistry: `${base}/pro` }));
    seen.length = 0;
    lines = [];
    expect(await cli(["login", "KEY-BUSY"])).toBe(1);
    expect(seen.some((s) => s.path === "/pro/activate")).toBe(false);
    expect(text()).toContain("busy");
  });

  it("login again with the same key reuses this machine's activation", async () => {
    await cli(["login", "KEY-VALID"]);
    seen.length = 0;
    await cli(["login", "KEY-VALID"]);
    expect(seen.some((s) => s.path === "/pro/activate")).toBe(false);
  });
});

describe("list and diff", () => {
  beforeEach(async () => { await cli(["init", "--yes"]); await cli(["add", "button"]); lines = []; });

  it("list shows free and pro, with installed marks", async () => {
    expect(await cli(["list"])).toBe(0);
    expect(text()).toMatch(/Free \(3\)/);
    expect(text()).toMatch(/✓ button/);
    expect(text()).toMatch(/Pro \(2\) — needs a license/);
  });

  it("diff shows your change against the registry", async () => {
    writeFileSync(join(project, "tekhx-ui/components/button/button.tsx"), "import { cn } from '../../lib/cn';\nexport const Button = () => cn('b');\n");
    expect(await cli(["diff", "button"])).toBe(0);
    expect(text()).toContain("-export const Button = () => cn('b');");
    expect(text()).toContain("+export const Button = () => cn('a');");
    lines = [];
    await cli(["add", "button", "--overwrite"]);
    lines = [];
    await cli(["diff", "button"]);
    expect(text()).toContain("matches the registry");
  });
});

describe("--html", () => {
  it("init --html needs no package.json, picks public/, installs the HTML base and remembers html", async () => {
    const site = mkdtempSync(join(tmpdir(), "tekhx-html-"));
    const { mkdirSync } = await import("node:fs");
    mkdirSync(join(site, "public"));
    expect(await run(["init", "--html", "--yes", "--registry", `${base}/r`, "--pro-registry", `${base}/pro`], io({ cwd: site }))).toBe(0);
    const cfg = JSON.parse(readFileSync(join(site, "tekhx-ui.json"), "utf8"));
    expect(cfg.dir).toBe("public/tekhx-ui");
    expect(cfg.html).toBe(true);
    expect(Object.keys(cfg.installed).sort()).toEqual(["base", "html-base"]);
    expect(readFileSync(join(site, "public/tekhx-ui/tekhx-ui.css"), "utf8")).toContain('@import "./html/tekhx-html.css";');
    expect(readFileSync(join(site, "public/tekhx-ui/tekhx-ui.js"), "utf8")).toContain('import { configure, start } from "./html/js/core.js";');
    expect(existsSync(join(site, "public/tekhx-ui/index.ts"))).toBe(false);
  });

  it("add maps names to their HTML items and rewrites the one script with each behaviour", async () => {
    await cli(["init", "--html", "--yes"]);
    lines = [];
    expect(await cli(["add", "button"])).toBe(0);
    const cfg = JSON.parse(read("tekhx-ui.json"));
    expect(cfg.installed["html-button"]).toBeTruthy();
    expect(cfg.installed.button).toBeUndefined();
    expect(read("tekhx-ui/html/snippets/button/variants.html")).toContain("tx-button");
    expect(read("tekhx-ui/tekhx-ui.css")).toContain("button.css");
    expect(text()).toContain("button (HTML)");
  });

  it("Pro HTML items need a license, like Pro React components", async () => {
    await cli(["init", "--html", "--yes"]);
    lines = [];
    expect(await cli(["add", "data-grid"])).toBe(1);
    expect(existsSync(join(project, "tekhx-ui/html/js/data-table.js"))).toBe(false);
    expect(text()).toMatch(/license|login/i);
    await cli(["login", "KEY-VALID"]);
    lines = [];
    expect(await cli(["add", "data-grid"])).toBe(0);
    expect(read("tekhx-ui/tekhx-ui.js")).toContain('import { dataTable } from "./html/js/data-table.js";');
  });

  it("list in an HTML project shows the HTML items", async () => {
    await cli(["init", "--html", "--yes"]);
    lines = [];
    expect(await cli(["list"])).toBe(0);
    expect(text()).toMatch(/button/);
    expect(text()).toMatch(/data-grid/);
  });
});

describe("helpers", () => {
  it("colour follows NO_COLOR and the terminal", () => {
    expect(colorEnabled({ NO_COLOR: "1" }, { isTTY: true })).toBe(false);
    expect(colorEnabled({}, { isTTY: true })).toBe(true);
    expect(colorEnabled({}, { isTTY: false })).toBe(false);
    expect(colorEnabled({ FORCE_COLOR: "1" }, { isTTY: false })).toBe(true);
  });

  it("no colour codes when colour is off", async () => {
    lines = [];
    await run(["--help"], io());
    expect(text()).not.toContain("\x1b[");
  });

  it("parses flags", () => {
    expect(parseArgs(["add", "a", "b", "--overwrite", "--dir=x", "-y"])).toEqual({ command: "add", args: ["a", "b"], opts: { overwrite: true, dir: "x", yes: true } });
    expect(() => parseArgs(["add", "--nope"])).toThrow("Unknown option");
  });

  it("resolves dependencies transitively, base first", () => {
    expect(resolveClosure(INDEX, ["data-grid"]).map((i) => i.name)).toEqual(["base", "lib-cn", "lib-print", "button", "data-grid"]);
    expect(suggest("dta-grid", ["data-grid", "button"])).toBe("data-grid");
  });

  it("unified diff hunks", () => {
    const h = unifiedDiff("a\nb\nc\n", "a\nB\nc\n");
    expect(h).toHaveLength(1);
    expect(h[0].lines.map((l) => l.join(""))).toEqual([" a", "-b", "+B", " c", " "]);
    expect(unifiedDiff("same", "same")).toEqual([]);
  });
});

/* ── create: a starter app from a template ─────────────────────────────── */
describe("create", () => {
  let templates;
  let parent;
  beforeEach(async () => {
    const { mkdirSync } = await import("node:fs");
    /* A tiny template set: shared files, a framework's own files (one overrides a shared one), a manifest. */
    templates = mkdtempSync(join(tmpdir(), "tekhx-tpl-"));
    const put = (p, c) => { mkdirSync(join(templates, p, ".."), { recursive: true }); writeFileSync(join(templates, p), c); };
    put("shared/src/brand.tsx", "export const APP_NAME = 'Acme';\n");
    put("shared/README.md", "shared readme\n");
    put("shared/_gitignore", "node_modules\n");
    put("next/package.json", JSON.stringify({ name: "my-app", dependencies: { react: "^19.0.0", next: "^16.0.0" } }));
    put("next/src/app/page.tsx", "export default function Page() { return null; }\n");
    put("next/README.md", "next readme\n");
    put("next/template.json", JSON.stringify({ title: "Next.js", dir: "src/tekhx-ui", port: 3000, components: ["button", "data-grid", "lib-cn"] }));
    put("vite/package.json", JSON.stringify({ name: "my-app", dependencies: { react: "^19.0.0" } }));
    put("vite/template.json", JSON.stringify({ title: "Vite", dir: "src/tekhx-ui", port: 5173, components: ["button"] }));
    parent = mkdtempSync(join(tmpdir(), "tekhx-create-"));
  });
  const create = (args, extra) => run(["create", ...args, "--registry", `${base}/r`, "--pro-registry", `${base}/pro`], io({ cwd: parent, templatesDir: templates, ...extra }));
  const at = (p) => join(parent, p);

  it("refuses without a license and writes nothing, pointing to the free path", async () => {
    expect(await create(["shop", "--template", "next"])).toBe(1);
    expect(text()).toContain("starter is built on Tekhx UI Pro");
    expect(text()).toContain("npx tekhx-ui login <key>");
    expect(text()).toContain("Nothing was written");
    expect(existsSync(at("shop"))).toBe(false);
  });

  it("copies the template, then installs its components with the license", async () => {
    await cli(["login", "KEY-VALID"]);
    lines = [];
    expect(await create(["My Shop", "--template", "next"], { env: { npm_config_user_agent: "pnpm/9.0.0 node/v22" } })).toBe(0);
    /* shared + framework files; the framework's own file wins; _gitignore becomes .gitignore */
    expect(readFileSync(at("My Shop/src/brand.tsx"), "utf8")).toContain("APP_NAME");
    expect(readFileSync(at("My Shop/README.md"), "utf8")).toBe("next readme\n");
    expect(existsSync(at("My Shop/.gitignore"))).toBe(true);
    expect(existsSync(at("My Shop/_gitignore"))).toBe(false);
    expect(existsSync(at("My Shop/template.json"))).toBe(false);
    /* package.json named after the folder */
    expect(JSON.parse(readFileSync(at("My Shop/package.json"), "utf8")).name).toBe("my-shop");
    /* init + add ran: config, free and pro sources, the generated css + barrel */
    const cfg = JSON.parse(readFileSync(at("My Shop/tekhx-ui.json"), "utf8"));
    expect(cfg.dir).toBe("src/tekhx-ui");
    expect(Object.keys(cfg.installed)).toEqual(expect.arrayContaining(["base", "button", "data-grid", "lib-cn", "lib-print"]));
    expect(readFileSync(at("My Shop/src/tekhx-ui/components/data-grid/data-grid.tsx"), "utf8")).toContain("DataGrid");
    expect(readFileSync(at("My Shop/src/tekhx-ui/index.ts"), "utf8")).toContain('export * from "./components/data-grid";');
    /* next steps, in the package manager that ran us */
    expect(text()).toContain("Created My Shop");
    expect(text()).toContain('cd "My Shop"');
    expect(text()).toContain("pnpm install");
    expect(text()).toContain("pnpm dev");
    expect(text()).toContain("src/brand.tsx");
    /* sub-steps stay quiet: no init/add "Next" hints about importing the stylesheet */
    expect(text()).not.toContain("Import the stylesheet once");
  });

  it("refuses a folder that is not empty", async () => {
    await cli(["login", "KEY-VALID"]);
    const { mkdirSync } = await import("node:fs");
    mkdirSync(at("taken"));
    writeFileSync(at("taken/notes.txt"), "mine");
    lines = [];
    expect(await create(["taken", "--template", "vite"])).toBe(1);
    expect(text()).toContain("is not empty");
    expect(readFileSync(at("taken/notes.txt"), "utf8")).toBe("mine");
    expect(existsSync(at("taken/package.json"))).toBe(false);
  });

  it("names the templates on an unknown one, and needs a folder", async () => {
    expect(await create(["app", "--template", "remix"])).toBe(1);
    expect(text()).toContain('Unknown template "remix"');
    expect(text()).toContain("--template next or --template vite");
    lines = [];
    expect(await create(["--template", "next"])).toBe(1);
    expect(text()).toContain("Name the new project's folder");
  });

  it("an icons-only license is told the kit is needed, and nothing is written", async () => {
    await cli(["login", "KEY-ICONS"]);
    lines = [];
    expect(await create(["shop", "--template", "next"])).toBe(1);
    expect(text()).toContain("licence doesn't include the starter's components");
    expect(existsSync(at("shop"))).toBe(false);
  });

  it("a revoked key is refused before anything is written", async () => {
    const { mkdirSync } = await import("node:fs");
    mkdirSync(configDir, { recursive: true });
    writeFileSync(join(configDir, "auth.json"), JSON.stringify({ key: "KEY-REVOKED", activationId: "act-1", product: "kit" }));
    expect(await create(["shop", "--template", "next"])).toBe(1);
    expect(text()).toContain("revoked");
    expect(existsSync(at("shop"))).toBe(false);
  });

  it("the shipped templates only name items the registry has, and carry no kit source", async () => {
    const { readdirSync, statSync } = await import("node:fs");
    const { TEMPLATES_DIR, TEMPLATE_NAMES, readTemplate, templateFiles } = await import("../src/scaffold.mjs");
    const indexFile = new URL("../../../apps/docs/public/r/index.json", import.meta.url);
    const names = existsSync(indexFile) ? new Set(JSON.parse(readFileSync(indexFile, "utf8")).items.map((i) => i.name)) : null;
    for (const t of TEMPLATE_NAMES) {
      const tpl = readTemplate(t);
      expect(tpl.components.length).toBeGreaterThan(10);
      if (names) expect(tpl.components.filter((n) => !names.has(n))).toEqual([]);
      const files = [...templateFiles(t).keys()];
      expect(files).toContain("src/brand.tsx");
      expect(files).toContain(".gitignore");
      /* the kit arrives through `add`, never inside a template */
      expect(files.filter((f) => f.startsWith(`${tpl.dir}/`))).toEqual([]);
    }
    /* nothing in the template folders but the three kinds */
    expect(readdirSync(TEMPLATES_DIR).filter((f) => statSync(join(TEMPLATES_DIR, f)).isDirectory()).sort()).toEqual(["next", "shared", "vite"]);
  });
});
