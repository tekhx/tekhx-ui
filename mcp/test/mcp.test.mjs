/* Drive the MCP server the way an editor does: spawn the bin, speak JSON-RPC over stdio. */
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const BIN = new URL("../bin/tekhx-ui-mcp.mjs", import.meta.url).pathname;
const sha = (s) => createHash("sha256").update(s).digest("hex");
const f = (path, content) => ({ path, content, hash: sha(content) });
const ITEMS = {
  base: { name: "base", type: "base", tier: "free", title: "Base", version: "0.1.0", dependsOn: { components: [], lib: [] }, css: ["styles/tokens.css"], files: [f("styles/tokens.css", ":root{}\n")] },
  button: { name: "button", type: "component", tier: "free", title: "Button", description: "Starts an action.", exports: ["Button"], version: "0.1.0", dependsOn: { components: [], lib: [] }, css: [], files: [f("components/button/button.tsx", "export const Button = 1;\n"), f("components/button/index.ts", "export * from './button';\n")] },
  "data-table": { name: "data-table", type: "component", tier: "pro", products: ["kit"], title: "Data Table", description: "Sort, filter and export rows.", exports: ["DataTable"], version: "0.1.0", dependsOn: { components: ["button"], lib: [] }, css: [], files: [] },
};
for (const i of Object.values(ITEMS)) i.hash = sha(JSON.stringify(i.files));
const INDEX = { name: "tekhx-ui", version: "0.1.0", layerStatement: "@layer tx.tokens;", cssOrder: ["styles/tokens.css"], items: Object.values(ITEMS).map(({ files, ...r }) => ({ ...r, files: files.map((x) => x.path) })) };
const DOCS = {
  button: { name: "button", title: "Button", tier: "free", install: "npx tekhx-ui add button", exports: ["Button"], dependsOn: { components: [], lib: [] }, description: "Starts an action.", docsUrl: "https://ui.tekhx.com/docs/#/button", props: { Button: { name: "Button", description: "", element: "button", inheritsNative: true, props: [{ name: "variant", type: '"solid" | "soft"', required: false, default: '"solid"', description: "Look." }] } }, examples: [{ section: "Variants", name: "button/variants", code: 'import { Button } from "@tekhx-ui/react";\nexport default () => <Button>Save</Button>;\n' }] },
};

let server;
let registry;
beforeAll(async () => {
  server = createServer((req, res) => {
    const p = new URL(req.url, "http://x").pathname;
    const send = (s, b) => { res.writeHead(s, { "content-type": "application/json" }); res.end(JSON.stringify(b)); };
    if (p === "/r/index.json") return send(200, INDEX);
    const d = p.match(/^\/r\/docs\/(.+)\.json$/);
    if (d) return DOCS[d[1]] ? send(200, DOCS[d[1]]) : send(404, {});
    const m = p.match(/^\/r\/(.+)\.json$/);
    if (m && ITEMS[m[1]]?.tier === "free") return send(200, ITEMS[m[1]]);
    send(404, {});
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  registry = `http://127.0.0.1:${server.address().port}/r`;
});
afterAll(() => new Promise((r) => server.close(r)));

function startMcp() {
  const child = spawn(process.execPath, [BIN, "--registry", registry], { stdio: ["pipe", "pipe", "pipe"], env: { ...process.env, XDG_CONFIG_HOME: mkdtempSync(join(tmpdir(), "mcp-cfg-")) } });
  const waiting = new Map();
  createInterface({ input: child.stdout }).on("line", (line) => {
    const msg = JSON.parse(line);
    waiting.get(msg.id)?.(msg);
    waiting.delete(msg.id);
  });
  let id = 0;
  const call = (method, params) => new Promise((resolve) => {
    id += 1;
    waiting.set(id, resolve);
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
  const notify = (method) => child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method }) + "\n");
  return { call, notify, stop: () => child.kill() };
}

describe("tekhx-ui-mcp over stdio", () => {
  it("handshakes and lists its three tools", async () => {
    const mcp = startMcp();
    const init = await mcp.call("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } });
    expect(init.result.serverInfo.name).toBe("tekhx-ui");
    expect(init.result.capabilities.tools).toBeDefined();
    mcp.notify("notifications/initialized");
    const list = await mcp.call("tools/list", {});
    expect(list.result.tools.map((t) => t.name)).toEqual(["search_components", "get_component", "add_component"]);
    expect((await mcp.call("nope/method", {})).error.code).toBe(-32601);
    mcp.stop();
  });

  it("search_components finds by words and tier", async () => {
    const mcp = startMcp();
    const res = await mcp.call("tools/call", { name: "search_components", arguments: { query: "filter export" } });
    expect(res.result.content[0].text).toContain("data-table — Data Table [pro]: Sort, filter and export rows.");
    const free = await mcp.call("tools/call", { name: "search_components", arguments: { query: "", tier: "free" } });
    expect(free.result.content[0].text).toContain("button");
    expect(free.result.content[0].text).not.toContain("data-table");
    mcp.stop();
  });

  it("get_component returns props and examples, with imports pointed at the install folder", async () => {
    const mcp = startMcp();
    const res = await mcp.call("tools/call", { name: "get_component", arguments: { name: "button" } });
    const t = res.result.content[0].text;
    expect(t).toContain("# Button (button) — Free");
    expect(t).toContain('`variant?: "solid" | "soft"` (default "solid") — Look.');
    expect(t).toContain('import { Button } from "@/tekhx-ui";');
    const missing = await mcp.call("tools/call", { name: "get_component", arguments: { name: "nope" } });
    expect(missing.result.isError).toBe(true);
    mcp.stop();
  });

  it("add_component sets the project up and copies the files in; a pro one without a key is refused", async () => {
    const project = mkdtempSync(join(tmpdir(), "mcp-proj-"));
    writeFileSync(join(project, "package.json"), JSON.stringify({ dependencies: { react: "^19.0.0" } }));
    const mcp = startMcp();
    const res = await mcp.call("tools/call", { name: "add_component", arguments: { names: ["button"], cwd: project } });
    expect(res.result.isError).toBeUndefined();
    expect(res.result.content[0].text).toContain("Added button");
    expect(existsSync(join(project, "tekhx-ui.json"))).toBe(true);
    expect(readFileSync(join(project, "tekhx-ui/components/button/button.tsx"), "utf8")).toContain("Button");
    const pro = await mcp.call("tools/call", { name: "add_component", arguments: { names: ["data-table"], cwd: project } });
    expect(pro.result.isError).toBe(true);
    expect(pro.result.content[0].text).toContain("is a Pro component — get a license at https://ui.tekhx.com/pricing");
    mcp.stop();
  });
});
