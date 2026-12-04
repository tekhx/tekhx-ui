/* tekhx-ui-mcp — a Model Context Protocol server over stdio.
 *
 * Tools:
 *   search_components  query → names, titles, tier, one-line description
 *   get_component      name  → description, install command, props, usage examples
 *   add_component      names + project dir → runs `tekhx-ui add` there (init first if needed)
 *
 * The protocol subset an editor needs (initialize, tools/list, tools/call, ping),
 * newline-delimited JSON-RPC 2.0 on stdin/stdout. No SDK: the only dependency is
 * the tekhx-ui CLI itself. Logs go to stderr, never stdout (stdout is the protocol). */
import { existsSync, readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { isAbsolute, join } from "node:path";
import { run } from "tekhx-ui";
import { CONFIG_FILE, DEFAULT_REGISTRY } from "tekhx-ui/constants";
import { fetchDocs, fetchIndex } from "tekhx-ui/registry";

/* The version editors see is the published package's own, read from package.json (shipped in the tarball). */
const PKG = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
export const SERVER_INFO = { name: "tekhx-ui", version: PKG.version };
const PROTOCOL = "2025-06-18";

export const TOOLS = [
  {
    name: "search_components",
    description: "Search Tekhx UI (React components for business dashboards: data tables, forms, records, approvals, printable documents). Returns component names, titles, tier (free/pro) and a one-line description. Use the name with get_component or add_component.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Words to match, e.g. 'table filter export', 'invoice', 'date range'. Empty lists everything." },
        tier: { type: "string", enum: ["free", "pro"], description: "Only free or only pro components." },
      },
    },
  },
  {
    name: "get_component",
    description: "Everything needed to use one Tekhx UI component: description, install command, dependencies, props (type, default, description) and the docs' usage examples as code.",
    inputSchema: { type: "object", properties: { name: { type: "string", description: "Component name, e.g. 'data-table'." } }, required: ["name"] },
  },
  {
    name: "add_component",
    description: "Copy Tekhx UI components (and everything they depend on) into a React project by running `npx tekhx-ui add`. Sets the project up first (`init`) when it has no tekhx-ui.json. Pro components need the user to have run `npx tekhx-ui login <key>` once.",
    inputSchema: {
      type: "object",
      properties: {
        names: { type: "array", items: { type: "string" }, minItems: 1, description: "Component names, e.g. ['button', 'data-table']." },
        cwd: { type: "string", description: "Absolute path of the project folder (where package.json is)." },
        overwrite: { type: "boolean", description: "Replace files the user changed locally. Default false (they are kept)." },
      },
      required: ["names", "cwd"],
    },
  },
];

const text = (t, isError = false) => ({ content: [{ type: "text", text: t }], ...(isError ? { isError: true } : {}) });

export function createServer({ registry } = {}) {
  const reg = registry ?? DEFAULT_REGISTRY;
  let indexCache = null;
  const index = async () => (indexCache ??= await fetchIndex(reg).catch((e) => { indexCache = null; throw e; }));

  async function search({ query = "", tier } = {}) {
    const words = String(query).toLowerCase().split(/\s+/).filter(Boolean);
    const comps = (await index()).items.filter((i) => i.type === "component" && (!tier || i.tier === tier));
    const scored = comps
      .map((i) => {
        const hay = `${i.name} ${i.title} ${i.description ?? ""} ${(i.exports ?? []).join(" ")}`.toLowerCase();
        const score = words.reduce((s, w) => s + (i.name.includes(w) ? 3 : 0) + (hay.includes(w) ? 1 : 0), 0);
        return { i, score };
      })
      .filter((x) => !words.length || x.score > 0)
      .sort((a, b) => b.score - a.score || a.i.name.localeCompare(b.i.name));
    if (!scored.length) return text(`No Tekhx UI component matches "${query}". Try fewer or broader words, or an empty query to list all ${comps.length}.`);
    return text(scored.map(({ i }) => `- ${i.name} — ${i.title} [${i.tier}]: ${i.description ?? ""}`).join("\n"));
  }

  async function get({ name } = {}) {
    if (!name) return text("Give a component name, e.g. get_component({ name: 'data-table' }).", true);
    const item = (await index()).items.find((i) => i.name === name && i.type === "component");
    if (!item) return text(`No component "${name}". Use search_components to find the right name.`, true);
    const d = await fetchDocs(reg, name);
    const out = [`# ${d.title} (${name}) — ${d.tier === "pro" ? "Pro" : "Free"}`, "", d.description ?? "", "", `Install: \`${d.install}\``];
    if (d.tier === "pro") out.push("Pro: needs a Tekhx UI license (`npx tekhx-ui login <key>`; https://ui.tekhx.com/pricing).");
    if (d.dependsOn?.components?.length) out.push(`Also installs: ${d.dependsOn.components.join(", ")}`);
    if (d.exports?.length) out.push(`Exports: ${d.exports.join(", ")}`, "", `Import from the install folder through the @/ alias (src/), e.g. \`import { ${d.exports[0]} } from "@/tekhx-ui";\`, and import \`@/tekhx-ui/tekhx-ui.css\` once at the app root. Without the alias, use a relative path to src/tekhx-ui.`);
    for (const [comp, p] of Object.entries(d.props ?? {})) {
      out.push("", `## ${comp} props`, p.description ? `${p.description}\n` : "");
      for (const prop of p.props ?? []) out.push(`- \`${prop.name}${prop.required ? "" : "?"}: ${prop.type}\`${prop.default ? ` (default ${prop.default})` : ""}${prop.description ? ` — ${prop.description.replace(/\n/g, " ")}` : ""}`);
      if (p.inheritsNative) out.push(`- …plus every native <${p.element}> attribute`);
    }
    for (const ex of d.examples ?? []) out.push("", `## Example: ${ex.section ?? ex.name}`, "```tsx", ex.code.replace(/from "@tekhx-ui\/react\/styles\.css"/g, 'from "@/tekhx-ui/tekhx-ui.css"').replace(/"@tekhx-ui\/react\/styles\.css"/g, '"@/tekhx-ui/tekhx-ui.css"').replace(/from "@tekhx-ui\/react"/g, 'from "@/tekhx-ui"').trimEnd(), "```");
    if (d.docsUrl) out.push("", `Docs: ${d.docsUrl}`);
    return text(out.join("\n"));
  }

  async function add({ names, cwd, overwrite } = {}) {
    if (!Array.isArray(names) || !names.length) return text("Give at least one component name in `names`.", true);
    if (!cwd || !isAbsolute(cwd)) return text("`cwd` must be the project's absolute path.", true);
    if (!existsSync(join(cwd, "package.json"))) return text(`No package.json in ${cwd}. Point cwd at the React project's folder.`, true);
    const lines = [];
    const io = { cwd, env: process.env, interactive: false, color: false, out: (s) => lines.push(s), err: (s) => lines.push(s), ask: async () => "" };
    const regArgs = registry ? ["--registry", registry] : [];
    if (!existsSync(join(cwd, CONFIG_FILE))) {
      const code = await run(["init", "--yes", ...regArgs], io);
      if (code !== 0) return text(lines.join("\n"), true);
      lines.push("");
    }
    const code = await run(["add", ...names, "--yes", ...(overwrite ? ["--overwrite"] : []), ...regArgs], io);
    return text(lines.join("\n"), code !== 0);
  }

  const tools = { search_components: search, get_component: get, add_component: add };

  /** One JSON-RPC message in, the reply out (null for a notification). */
  async function handle(msg) {
    const reply = (result) => (msg.id === undefined ? null : { jsonrpc: "2.0", id: msg.id, result });
    const error = (code, message) => (msg.id === undefined ? null : { jsonrpc: "2.0", id: msg.id, error: { code, message } });
    switch (msg.method) {
      case "initialize":
        return reply({ protocolVersion: msg.params?.protocolVersion ?? PROTOCOL, capabilities: { tools: { listChanged: false } }, serverInfo: SERVER_INFO, instructions: "Tekhx UI components are copied into the project as source. search_components → get_component (props + examples) → add_component." });
      case "ping":
        return reply({});
      case "tools/list":
        return reply({ tools: TOOLS });
      case "tools/call": {
        const fn = tools[msg.params?.name];
        if (!fn) return error(-32602, `Unknown tool: ${msg.params?.name}`);
        try {
          return reply(await fn(msg.params?.arguments ?? {}));
        } catch (err) {
          return reply(text(`${err.message}${err.hint ? `\n${err.hint}` : ""}`, true));
        }
      }
      default:
        if (msg.method?.startsWith("notifications/")) return null;
        return error(-32601, `Method not found: ${msg.method}`);
    }
  }
  return { handle };
}

export function serveStdio(options) {
  const server = createServer(options);
  const rl = createInterface({ input: process.stdin });
  rl.on("line", async (line) => {
    if (!line.trim()) return;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n");
      return;
    }
    const res = await server.handle(msg);
    if (res) process.stdout.write(JSON.stringify(res) + "\n");
  });
  rl.on("close", () => process.exit(0));
}
