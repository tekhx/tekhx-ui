/* tekhx-ui — copy Tekhx UI components into a React project.
 *
 *   npx tekhx-ui init                 set up tekhx-ui.json + the base styles
 *   npx tekhx-ui add <names…>         copy components (and what they need) in
 *   npx tekhx-ui list                 every component, free/pro, installed marks
 *   npx tekhx-ui diff <name>          your copy vs the registry
 *   npx tekhx-ui login <key>          unlock Pro on this machine
 *   npx tekhx-ui logout | whoami
 *   npx tekhx-ui create <dir> --template next|vite   a ready app (starter) to build on
 *   npx tekhx-ui init --html / add <names…> --html     the plain HTML (+ Tailwind) version: markup, CSS, a small JS layer
 *
 * Plain Node, no dependencies. Every command is `run(argv, io)` so tests (and the
 * MCP server) drive it without a terminal. */
import { existsSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { CLI_VERSION, CONFIG_FILE, DEFAULT_PRO_REGISTRY, DEFAULT_REGISTRY, DOCS_URL, PRICING_URL } from "./constants.mjs";
import { unifiedDiff } from "./diff.mjs";
import { fileBytes, importPath, planItem, resolveClosure, safeTarget, writeGenerated, writePlanned } from "./install.mjs";
import { activate, deactivate, fetchFreeItem, fetchIndex, fetchProItem, LICENSE_MESSAGES, whoami } from "./registry.mjs";
import { checkTarget, packageManager, readTemplate, TEMPLATE_NAMES, writeTemplate } from "./scaffold.mjs";
import { clearAuth, findProjectRoot, machineId, maskKey, readAuth, readProjectConfig, sha256, UserError, userConfigDir, writeAuth, writeProjectConfig } from "./store.mjs";
import { makeUi, processIo } from "./ui.mjs";

const FLAGS = { "--dir": "dir", "--registry": "registry", "--pro-registry": "proRegistry", "--cwd": "cwd", "--template": "template", "-t": "template" };
const BOOLS = { "--overwrite": "overwrite", "--yes": "yes", "-y": "yes", "--help": "help", "-h": "help", "--version": "version", "-v": "version", "--json": "json", "--html": "html" };

export function parseArgs(argv) {
  const opts = {};
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const [flag, inline] = a.startsWith("--") && a.includes("=") ? [a.slice(0, a.indexOf("=")), a.slice(a.indexOf("=") + 1)] : [a, undefined];
    if (FLAGS[flag]) {
      const v = inline ?? argv[++i];
      if (v === undefined || v.startsWith("-")) throw new UserError(`${flag} needs a value.`);
      opts[FLAGS[flag]] = v;
    } else if (BOOLS[flag]) opts[BOOLS[flag]] = true;
    else if (a.startsWith("-")) throw new UserError(`Unknown option ${a}.`, { hint: "Run `npx tekhx-ui --help`." });
    else rest.push(a);
  }
  return { command: rest[0], args: rest.slice(1), opts };
}

const HELP = (c) => `${c.bold("tekhx-ui")} ${c.dim(`v${CLI_VERSION}`)} — React components for business dashboards

${c.bold("Usage")}
  npx tekhx-ui create <dir> --template next|vite
                                             a ready app to build on (Pro): shell, sign-in,
                                             dashboard, a table with record forms, a print
  npx tekhx-ui init [--dir src/tekhx-ui]     set up this project
  npx tekhx-ui add <name…> [--overwrite]     copy components in (with everything they need)
  npx tekhx-ui list                          all components; ✓ marks installed ones
  npx tekhx-ui diff <name>                   your copy vs the latest version
  npx tekhx-ui login <license-key>           unlock Pro components on this machine
  npx tekhx-ui logout                        release this machine's activation
  npx tekhx-ui whoami                        which license this machine uses

${c.bold("Plain HTML (+ Tailwind)")} ${c.dim("— server-rendered apps: Laravel, Django, Rails, htmx, Alpine")}
  npx tekhx-ui init --html                   set up: the stylesheet, the JS core, the Tailwind theme
  npx tekhx-ui add dialog data-table --html  each component's CSS, its markup (snippets) and its behaviour
                                             (in an --html project, --html is the default)

${c.bold("Options")}
  --yes, -y            no questions: keep your changed files, use defaults
  --overwrite          replace files you changed locally
  --template, -t       next | vite — the starter \`create\` copies
  --registry <url>     free registry (default ${DEFAULT_REGISTRY})
  --pro-registry <url> Pro registry (default ${DEFAULT_PRO_REGISTRY})
  --cwd <path>         run as if in this folder
  --html               the plain HTML version of the components (same licence)

Docs: ${DOCS_URL} · Pro: ${PRICING_URL}`;

export async function run(argv, io = processIo()) {
  const ui = makeUi(io);
  try {
    const { command, args, opts } = parseArgs(argv);
    if (opts.version) { ui.info(CLI_VERSION); return 0; }
    if (opts.help || !command || command === "help") { ui.info(HELP(ui.c)); return 0; }
    const ctx = { io, ui, opts, cwd: opts.cwd ? resolve(io.cwd, opts.cwd) : io.cwd, authDir: io.configDir ?? userConfigDir(io.env) };
    const commands = { init, add, list, diff, login, logout, whoami: whoamiCmd, create };
    const fn = commands[command];
    if (!fn) throw new UserError(`Unknown command "${command}".`, { hint: "Run `npx tekhx-ui --help`." });
    return (await fn(ctx, args)) ?? 0;
  } catch (err) {
    if (err instanceof UserError) {
      ui.fail(err.message);
      if (err.hint) ui.info(`  ${ui.c.dim(err.hint)}`);
      return 1;
    }
    ui.fail(`Unexpected error: ${err?.stack ?? err}`);
    return 2;
  }
}

/* ── shared ── */

function project(ctx, { needConfig = true } = {}) {
  /* A plain-HTML project (Django, Rails, a static site) may have no package.json: its root is where
     tekhx-ui.json is, or the current folder for `init --html`. */
  const root = findProjectRoot(ctx.cwd) ?? (existsSync(join(ctx.cwd, CONFIG_FILE)) || ctx.opts.html ? ctx.cwd : null);
  if (!root) throw new UserError("No package.json here or above.", { hint: "Run this inside your React project's folder (or add --html for a plain HTML project)." });
  const cfg = readProjectConfig(root);
  if (needConfig && !cfg) throw new UserError(`This project is not set up yet (no ${CONFIG_FILE}).`, { hint: "Run `npx tekhx-ui init` first." });
  return { root, cfg };
}

const registries = (ctx, cfg) => ({
  registry: ctx.opts.registry ?? cfg?.registry ?? DEFAULT_REGISTRY,
  proRegistry: ctx.opts.proRegistry ?? cfg?.proRegistry ?? DEFAULT_PRO_REGISTRY,
});

/** Fetch every item's full JSON (free from the static registry, pro from the API).
 *  All-or-nothing: nothing is written until every download succeeded. */
async function download(ctx, items, reg, wanted = []) {
  const auth = licenseCheck(ctx, items, wanted);
  const out = [];
  for (const item of items) {
    try {
      out.push(item.tier === "pro" ? await fetchProItem(reg.proRegistry, item.name, auth) : await fetchFreeItem(reg.registry, item.name));
    } catch (err) {
      /* The server is the authority on what a key covers; name what was ASKED for, not the helper that tripped. */
      if (err.code === "not_entitled" && err.product) throw notEntitled(err.product, items.filter((i) => i.tier === "pro" && (!i.products || !i.products.includes(err.product))), wanted);
      throw err;
    }
  }
  return out;
}

/** Before any download: no key → the buy message; a key for another product → the upsell. */
function licenseCheck(ctx, items, wanted) {
  const pro = items.filter((i) => i.tier === "pro");
  const auth = readAuth(ctx.authDir);
  if (pro.length && !auth) {
    const askedPro = wanted.filter((n) => pro.some((i) => i.name === n));
    const named = askedPro.length ? askedPro : pro.filter((i) => i.type === "component").map((i) => i.name);
    const list = named.map((n) => `"${n}"`).join(", ");
    const freeAsked = wanted.filter((n) => !askedPro.includes(n) && !pro.some((i) => i.name === n));
    throw new UserError(`${list} ${named.length > 1 ? "are Pro components" : "is a Pro component"} — get a license at ${PRICING_URL}, then \`npx tekhx-ui login <key>\`.`, {
      code: "missing_key",
      hint: freeAsked.length ? `Nothing was installed. The free one${freeAsked.length > 1 ? "s" : ""} on ${freeAsked.length > 1 ? "their" : "its"} own: \`npx tekhx-ui add ${freeAsked.join(" ")}\`` : "Free components install without a key: `npx tekhx-ui list` marks which are free.",
    });
  }
  const product = auth?.product;
  if (pro.length && product) {
    const outside = pro.filter((i) => i.products && !i.products.includes(product));
    if (outside.length) throw notEntitled(product, outside, wanted);
  }
  return auth;
}

const PRODUCT_NAMES = { kit: "Tekhx UI", icons: "Tekhx Icons" };
function notEntitled(product, outside, wanted) {
  const asked = outside.filter((i) => wanted.includes(i.name)).map((i) => i.name);
  const names = (asked.length ? asked : outside.filter((i) => i.type === "component").map((i) => i.name));
  const list = (names.length ? names : outside.map((i) => i.name)).join(", ");
  return new UserError(`Your ${PRODUCT_NAMES[product] ?? product} licence doesn't include ${list} — the full kit does: ${PRICING_URL}`, { code: "not_entitled", hint: product === "icons" ? "Your licence covers `npx tekhx-ui add icons` (all icons) and `npx tekhx-ui add icons-svg` (the SVG files). Nothing was installed." : undefined });
}

const recordOf = (item, planned, prev) => ({
  type: item.type,
  ...(item.overrides ? { overrides: item.overrides } : {}),
  version: item.version,
  /* A file kept as the user changed it means this item is NOT at the registry version. */
  hash: planned.some((p) => p.kept) ? prev?.hash ?? null : item.hash,
  css: item.css ?? [],
  files: Object.fromEntries(planned.map((p) => [p.file.path, p.kept ? prev?.files?.[p.file.path] ?? null : p.hash])),
});

/** Write items into the project; asks before replacing a file the user changed. */
async function installItems(ctx, root, cfg, full) {
  const dir = join(root, cfg.dir);
  const { ui, opts } = ctx;
  const summary = { created: [], updated: [], same: [], kept: [] };
  let overwriteAll = Boolean(opts.overwrite);
  /* Paths another item owns: `icons` overrides the free Icon's glyph files, so once it is
     installed a later `add icon` must not put the core set back. */
  const overriding = (name) => new Set([...Object.entries(cfg.installed), ...full.map((i) => [i.name, { overrides: i.overrides, files: Object.fromEntries(i.files.map((f) => [f.path, true])) }])]
    .filter(([, rec]) => rec.overrides?.includes(name))
    .flatMap(([, rec]) => Object.keys(rec.files ?? {})));
  const knownHash = (path) => {
    for (const rec of Object.values(cfg.installed)) if (typeof rec.files?.[path] === "string") return rec.files[path];
    return null;
  };
  for (const item of full) {
    const prev = cfg.installed[item.name];
    const plan = planItem(dir, item, prev, { skip: overriding(item.name), knownHash });
    for (const p of plan) {
      if (p.action === "same") continue;
      if (p.action === "modified" && !overwriteAll) {
        const rel = relative(root, p.target);
        const yes = !opts.yes && (await ui.confirm(`${rel} was changed locally. Replace it with the registry version?`, false));
        if (!yes) { p.kept = true; summary.kept.push(rel); continue; }
      }
      writePlanned(p);
    }
    const changed = plan.filter((p) => !p.kept && p.action !== "same");
    if (!prev) summary.created.push(item.name);
    else if (changed.length) summary.updated.push(item.name);
    else summary.same.push(item.name);
    cfg.installed[item.name] = recordOf(item, plan, prev);
  }
  return summary;
}

/** Where the app's entry is, to say exactly which import line to add. */
function entryFile(root) {
  for (const f of ["src/main.tsx", "src/main.ts", "src/main.jsx", "src/index.tsx", "src/index.ts", "app/layout.tsx", "src/app/layout.tsx", "pages/_app.tsx", "src/pages/_app.tsx"]) if (existsSync(join(root, f))) return join(root, f);
  return null;
}

/* ── init ── */

async function init(ctx) {
  const { ui, opts } = ctx;
  const { root, cfg: existing } = project(ctx, { needConfig: false });
  const html = Boolean(opts.html || existing?.html);
  if (!html) {
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies };
    if (!deps.react) ui.warn("react is not in package.json — Tekhx UI components are React 19 components. For a plain HTML project: `npx tekhx-ui init --html`.");
    else if (/^[~^]?(1[0-8])\./.test(deps.react)) ui.warn(`react ${deps.react} found — Tekhx UI needs React 19.`);
    if (!existsSync(join(root, "tsconfig.json"))) ui.warn("No tsconfig.json — the components are TypeScript (.tsx). Vite, Next.js and most bundlers compile them as they are.");
  }

  /* HTML: the files are static assets, served as they are — public/ (Laravel, Rails, Express), static/ (Django, Hugo). */
  const fallbackDir = html
    ? (existsSync(join(root, "public")) ? "public/tekhx-ui" : existsSync(join(root, "static")) ? "static/tekhx-ui" : "tekhx-ui")
    : existsSync(join(root, "src")) ? "src/tekhx-ui" : "tekhx-ui";
  const dir = (opts.dir ?? existing?.dir ?? (opts.yes ? fallbackDir : await ui.input("Where should components go?", fallbackDir))).replace(/\/+$/, "");
  safeTarget(root, dir);
  const reg = registries(ctx, existing);
  const cfg = { ...(existing ?? {}), dir, registry: reg.registry, proRegistry: reg.proRegistry, installed: existing?.installed ?? {}, ...(html ? { html: true } : {}) };

  ui.step(`Fetching the component list from ${ui.c.dim(reg.registry)}`);
  const index = await fetchIndex(reg.registry);
  cfg.version = index.version;
  const items = resolveClosure(index, html ? ["html-base"] : []).filter((i) => i.name === "base" || i.name === "html-base");
  const full = await download(ctx, items, reg);
  const summary = await installItems(ctx, root, cfg, full);
  writeGenerated(join(root, dir), index, cfg.installed);
  writeProjectConfig(root, cfg);

  ui.ok(`${existing ? "Updated" : "Created"} ${CONFIG_FILE} — components go in ${ui.c.bold(dir)}`);
  ui.ok(`Base styles and fonts ${summary.created.length ? "installed" : "up to date"} (${dir}/styles, ${dir}/fonts${html ? `, ${dir}/html` : ""})`);
  if (html) {
    const url = `/${dir.replace(/^(public|static)\//, "")}`;
    ui.info("");
    ui.info(`${ui.c.bold("Next")}`);
    ui.info(`  1. In your layout's <head>: the boot script inline (${dir}/html/js/boot.js — the theme with no flash), then`);
    ui.info(`     ${ui.c.cyan(`<link rel="stylesheet" href="${url}/tekhx-ui.css">`)}`);
    ui.info(`     ${ui.c.cyan(`<script type="module" src="${url}/tekhx-ui.js"></script>`)}`);
    ui.info(`  2. Add components:  ${ui.c.cyan("npx tekhx-ui add dialog select data-table")}  — markup to copy is in ${dir}/html/snippets`);
    ui.info(`  Tailwind: ${dir}/html/tailwind/theme.css (v4) or preset.js (v3) puts the kit's colours, radii and fonts in your theme — ${ui.c.dim(`${DOCS_URL}/html/`)}`);
    return 0;
  }
  const entry = entryFile(root);
  const cssImport = entry ? importPath(entry, join(root, dir, "tekhx-ui.css")) : `./${dir}/tekhx-ui.css`;
  ui.info("");
  ui.info(`${ui.c.bold("Next")}`);
  ui.info(`  1. Import the stylesheet once${entry ? ` in ${relative(root, entry)}` : ""}:  ${ui.c.cyan(`import "${cssImport}";`)}`);
  ui.info(`  2. Add components:  ${ui.c.cyan("npx tekhx-ui add button input dialog")}`);
  if (entry && /[\\/]app[\\/]layout\.[jt]sx?$/.test(entry)) ui.info(`  Next.js: the no-flash theme script and Server Component notes are in Installation › Next.js — ${ui.c.dim(`${DOCS_URL}/installation/`)}`);
  return 0;
}

/* ── add ── */

async function add(ctx, names) {
  const { ui, opts } = ctx;
  if (!names.length) throw new UserError("Name at least one component.", { hint: "e.g. `npx tekhx-ui add button data-table` — `npx tekhx-ui list` shows them all." });
  const { root, cfg } = project(ctx);
  const reg = registries(ctx, cfg);
  const index = await fetchIndex(reg.registry);
  /* --html (the default in a project set up with `init --html`): the HTML item of each component. */
  const html = Boolean(opts.html || cfg.html);
  const wanted = [...new Set(names.map((n) => n.toLowerCase()).map((n) => (html && !n.startsWith("html-") && index.items.some((i) => i.name === `html-${n}`) ? `html-${n}` : n)))];
  const closure = resolveClosure(index, html ? [...wanted, "html-base"] : wanted);
  /* What was asked for is (re)installed; a dependency already here is left alone
     unless --overwrite — your project keeps the version it was built against. */
  const todo = closure.filter((i) => wanted.includes(i.name) || !cfg.installed[i.name] || (opts.overwrite && cfg.installed[i.name].hash !== i.hash));
  const deps = closure.filter((i) => !wanted.includes(i.name) && i.type === "component" && !cfg.installed[i.name]).map((i) => i.name);
  const pending = todo.filter((i) => opts.overwrite || !(cfg.installed[i.name]?.hash === i.hash && wanted.includes(i.name) && filesPresent(root, cfg, i)));

  if (!pending.length) {
    ui.ok(`${wanted.join(", ")} ${wanted.length > 1 ? "are" : "is"} already installed and up to date.`);
    return 0;
  }
  const proCount = pending.filter((i) => i.tier === "pro").length;
  if (proCount) licenseCheck(ctx, pending, wanted);
  ui.step(`Installing ${wanted.map((n) => ui.c.bold(n)).join(", ")}${deps.length ? ui.c.dim(` (+ ${deps.length} new dependenc${deps.length === 1 ? "y" : "ies"}: ${deps.join(", ")})`) : ""}`);
  if (proCount) ui.step(`Downloading ${proCount} Pro item${proCount > 1 ? "s" : ""} with your license`);
  const full = await download(ctx, pending, reg, wanted);
  const summary = await installItems(ctx, root, cfg, full);
  cfg.version = index.version;
  writeGenerated(join(root, cfg.dir), index, cfg.installed);
  writeProjectConfig(root, cfg);

  const comps = (list) => list.filter((n) => !n.startsWith("lib-") && n !== "base" && n !== "html-base").map((n) => (n.startsWith("html-") ? `${n.slice(5)} (HTML)` : n));
  if (comps(summary.created).length) ui.ok(`Added ${comps(summary.created).join(", ")}`);
  if (comps(summary.updated).length) ui.ok(`Updated ${comps(summary.updated).join(", ")}`);
  if (comps(summary.same).length) ui.ok(`Up to date: ${comps(summary.same).join(", ")}`);
  for (const k of summary.kept) ui.warn(`Kept your version of ${k} (run with --overwrite to replace it)`);
  if (html) {
    const snippets = full.flatMap((i) => i.files.map((f) => f.path)).filter((p) => p.startsWith("html/snippets/"));
    if (snippets.length) ui.info(`  ${ui.c.dim("Markup to copy:")} ${snippets.slice(0, 3).map((p) => `${cfg.dir}/${p}`).join(", ")}${snippets.length > 3 ? ` (+${snippets.length - 3} more)` : ""}`);
    return 0;
  }
  const first = wanted.map((n) => index.items.find((i) => i.name === n)).find((i) => i?.exports?.length);
  if (first) ui.info(`  ${ui.c.dim("Use:")} ${ui.c.cyan(`import { ${first.exports[0]} } from "${importPath(join(root, "src", "x.tsx"), join(root, cfg.dir))}";`)}`);
  return 0;
}

function filesPresent(root, cfg, item) {
  return (item.files ?? []).every((p) => existsSync(join(root, cfg.dir, p)));
}

/* ── create ── */

const TEMPLATE_TITLES = { next: "Next.js", vite: "Vite + React Router" };

/** A starter's sub-steps (init, add) report through this: only problems reach the terminal. */
const quietUi = (ui) => ({ ...ui, info: () => {}, step: () => {}, ok: () => {} });

/**
 * `create <dir> --template next|vite`: copy a starter app into a new folder, then `init` + `add` the
 * components it uses. The starters are built on Pro components, so the licence is checked before
 * anything is written — a free-only buyer gets the reason and the free path instead of half a project.
 */
async function create(ctx, [dirArg, extra]) {
  const { ui, opts } = ctx;
  if (!dirArg) throw new UserError("Name the new project's folder.", { hint: "e.g. `npx tekhx-ui create my-app --template next` (or `--template vite`)." });
  if (extra) throw new UserError(`One folder at a time ("${dirArg}" and "${extra}" given).`);
  const name = (opts.template ?? (await ui.input(`Which starter? ${TEMPLATE_NAMES.join(" or ")}`, "next"))).toLowerCase();
  const templatesDir = ctx.io.templatesDir; // tests point this at their own fixtures
  const tpl = readTemplate(name, templatesDir);
  const target = resolve(ctx.cwd, dirArg);
  checkTarget(target);
  const reg = { registry: opts.registry ?? DEFAULT_REGISTRY, proRegistry: opts.proRegistry ?? DEFAULT_PRO_REGISTRY };

  ui.step(`Fetching the component list from ${ui.c.dim(reg.registry)}`);
  const index = await fetchIndex(reg.registry);
  const closure = resolveClosure(index, tpl.components);
  const pro = closure.filter((i) => i.tier === "pro");
  if (pro.length) {
    const auth = readAuth(ctx.authDir);
    if (!auth) {
      throw new UserError(`The ${TEMPLATE_TITLES[name]} starter is built on Tekhx UI Pro (app shell, data table, charts, documents…) — get a license at ${PRICING_URL}, then \`npx tekhx-ui login <key>\` and run this again.`, {
        code: "missing_key",
        hint: "Nothing was written. Free components work in any React project: `npx tekhx-ui init`, then `npx tekhx-ui add button input dialog`.",
      });
    }
    const outside = auth.product ? pro.filter((i) => i.products && !i.products.includes(auth.product)) : [];
    if (outside.length) {
      throw new UserError(`Your ${PRODUCT_NAMES[auth.product] ?? auth.product} licence doesn't include the starter's components — the full kit does: ${PRICING_URL}`, { code: "not_entitled", hint: "Nothing was written." });
    }
    ui.step("Checking your license");
    await whoami(reg.proRegistry, auth);
  }

  const shown = relative(ctx.cwd, target) || ".";
  ui.step(`Creating ${ui.c.bold(shown)} from the ${TEMPLATE_TITLES[name]} starter`);
  const files = writeTemplate(name, target, templatesDir);
  const componentCount = tpl.components.filter((n) => !n.startsWith("lib-")).length;
  ui.step(`Installing ${componentCount} components${pro.length ? " with your license" : ""}`);
  const sub = { ...ctx, ui: quietUi(ui), cwd: target, opts: { ...opts, yes: true, overwrite: false, dir: tpl.dir, registry: reg.registry, proRegistry: reg.proRegistry } };
  try {
    await init(sub);
    await add(sub, tpl.components);
  } catch (err) {
    if (err instanceof UserError) {
      err.hint = `${err.hint ? `${err.hint} ` : ""}The app's files are in ${shown}; once that is sorted, finish there with \`npx tekhx-ui init --yes && npx tekhx-ui add ${tpl.components.join(" ")}\`.`;
    }
    throw err;
  }

  const pm = packageManager(ctx.io.env ?? {});
  const runDev = pm === "npm" ? "npm run dev" : `${pm} dev`;
  ui.ok(`Created ${ui.c.bold(shown)} — ${files.length} app files and ${componentCount} components in ${tpl.dir}`);
  ui.info("");
  ui.info(ui.c.bold("Next"));
  if (shown !== ".") ui.info(`  ${ui.c.cyan(`cd ${shown.includes(" ") ? `"${shown}"` : shown}`)}`);
  ui.info(`  ${ui.c.cyan(`${pm} install`)}`);
  ui.info(`  ${ui.c.cyan(runDev)}   ${ui.c.dim(`→ http://localhost:${tpl.port}`)}`);
  ui.info("");
  ui.info(`  Make it yours in ${ui.c.bold("src/brand.tsx")} (name, logo, colour, letterhead); the sample data is in ${ui.c.bold("src/data")}.`);
  ui.info(`  ${ui.c.dim(`README.md has the map of the app. Guide: ${DOCS_URL}/starter/`)}`);
  return 0;
}

/* ── list ── */

async function list(ctx) {
  const { ui, opts } = ctx;
  const root = findProjectRoot(ctx.cwd) ?? (existsSync(join(ctx.cwd, CONFIG_FILE)) ? ctx.cwd : null);
  const cfg = root ? readProjectConfig(root) : null;
  const reg = registries(ctx, cfg);
  const index = await fetchIndex(reg.registry);
  const comps = index.items.filter((i) => i.type === (opts.html || cfg?.html ? "html" : "component"));
  if (opts.json) {
    ui.info(JSON.stringify(comps.map((i) => ({ name: i.name, title: i.title, tier: i.tier, description: i.description, installed: Boolean(cfg?.installed?.[i.name]) })), null, 2));
    return 0;
  }
  const width = Math.max(...comps.map((i) => i.name.length));
  for (const tier of ["free", "pro"]) {
    const rows = comps.filter((i) => i.tier === tier);
    ui.info("");
    ui.info(ui.c.bold(tier === "free" ? `Free (${rows.length})` : `Pro (${rows.length}) — needs a license: ${PRICING_URL}`));
    for (const i of rows) {
      const have = cfg?.installed?.[i.name];
      const mark = have ? (have.hash === i.hash ? ui.c.green("✓") : ui.c.yellow("↑")) : " ";
      ui.info(`  ${mark} ${i.name.padEnd(width)}  ${ui.c.dim(i.title)}`);
    }
  }
  ui.info("");
  ui.info(ui.c.dim(`✓ installed · ↑ update available · v${index.version}`));
  return 0;
}

/* ── diff ── */

async function diff(ctx, [name]) {
  const { ui } = ctx;
  if (!name) throw new UserError("Which component? e.g. `npx tekhx-ui diff button`.");
  const { root, cfg } = project(ctx);
  const reg = registries(ctx, cfg);
  const index = await fetchIndex(reg.registry);
  const entry = index.items.find((i) => i.name === name);
  if (!entry) resolveClosure(index, [name]);
  const [item] = await download(ctx, [entry], reg);
  const dir = join(root, cfg.dir);
  let changes = 0;
  for (const f of item.files) {
    const target = safeTarget(dir, f.path);
    const rel = relative(root, target);
    if (!existsSync(target)) { ui.info(ui.c.yellow(`+ ${rel} (not in your project)`)); changes++; continue; }
    const local = readFileSync(target);
    const remote = fileBytes(f);
    if (sha256(local) === sha256(remote)) continue;
    changes++;
    if (f.encoding === "base64") { ui.info(ui.c.yellow(`~ ${rel} (binary, differs)`)); continue; }
    ui.info(ui.c.bold(`--- ${rel} (yours)`));
    ui.info(ui.c.bold(`+++ ${rel} (registry v${item.version})`));
    for (const h of unifiedDiff(local.toString("utf8"), remote.toString("utf8"))) {
      ui.info(ui.c.cyan(h.header));
      for (const [op, line] of h.lines) ui.info(op === "+" ? ui.c.green(`+${line}`) : op === "-" ? ui.c.red(`-${line}`) : ` ${line}`);
    }
  }
  if (!changes) ui.ok(`${name}: your copy matches the registry (v${item.version}).`);
  else ui.info(ui.c.dim(`${changes} file${changes > 1 ? "s" : ""} differ. \`npx tekhx-ui add ${name} --overwrite\` takes the registry version.`));
  return 0;
}

/* ── login / logout / whoami ── */

async function login(ctx, [keyArg]) {
  const { ui } = ctx;
  const key = (keyArg ?? (await ctx.io.ask?.("License key: ")) ?? "").trim();
  if (!key) throw new UserError("Paste your license key: `npx tekhx-ui login <key>`.", { hint: `It is in the email from Polar after you buy at ${PRICING_URL}.` });
  const root = findProjectRoot(ctx.cwd);
  const reg = registries(ctx, root ? readProjectConfig(root) : null);
  const prev = readAuth(ctx.authDir);
  let license = null;
  let activationId = null;
  /* Same key on the same machine: reuse the activation instead of spending another seat. */
  if (prev?.key === key && prev.activationId && prev.proRegistry === reg.proRegistry) {
    try {
      license = await whoami(reg.proRegistry, prev);
      activationId = prev.activationId;
    } catch (err) {
      if (!(err instanceof UserError) || err.code === "network" || err.code === "license_unavailable" || err.code === "license_busy" || err.code === "not_configured") throw err;
    }
  }
  if (!license) {
    ui.step("Checking your license key");
    const res = await activate(reg.proRegistry, key, `tekhx-ui CLI · ${machineId()}`);
    activationId = res.activationId ?? null;
    license = res.license;
  }
  const file = writeAuth(ctx.authDir, { key, activationId, product: license?.product ?? null, proRegistry: reg.proRegistry, savedAt: new Date().toISOString() });
  const productName = PRODUCT_NAMES[license?.product] ?? "Tekhx UI";
  ui.ok(`Logged in${license?.customer?.email ? ` as ${ui.c.bold(license.customer.email)}` : ""} — ${productName} unlocked on this machine.`);
  if (license?.product === "icons") ui.info(`  ${ui.c.dim("Next: `npx tekhx-ui add icons` (every icon for <Icon>) · `npx tekhx-ui add icons-svg` (the .svg files)")}`);
  ui.info(`  ${ui.c.dim(`${license?.limitActivations ? `Up to ${license.limitActivations} machines on this license · ` : ""}key ${maskKey(key)} saved in ${file}`)}`);
  return 0;
}

async function logout(ctx) {
  const { ui } = ctx;
  const auth = readAuth(ctx.authDir);
  if (!auth) { ui.ok("Not logged in."); return 0; }
  if (auth.activationId) {
    try {
      await deactivate(auth.proRegistry ?? DEFAULT_PRO_REGISTRY, auth);
      ui.ok("Released this machine's activation.");
    } catch (err) {
      ui.warn(`Could not release the activation (${err.message}). Free the seat in Polar's customer portal if you need it.`);
    }
  }
  clearAuth(ctx.authDir);
  ui.ok("Logged out — the license key was removed from this machine.");
  return 0;
}

async function whoamiCmd(ctx) {
  const { ui } = ctx;
  const auth = readAuth(ctx.authDir);
  if (!auth) throw LICENSE_MESSAGES.missing_key();
  const root = findProjectRoot(ctx.cwd);
  const reg = registries(ctx, root ? readProjectConfig(root) : null);
  const me = await whoami(ctx.opts.proRegistry ?? auth.proRegistry ?? reg.proRegistry, auth);
  ui.ok(`${PRODUCT_NAMES[me.product] ?? "Tekhx UI"} — ${me.customer?.name ?? me.customer?.email ?? "licensed"}${me.customer?.email && me.customer?.name ? ` <${me.customer.email}>` : ""}`);
  ui.info(`  key ${me.displayKey ?? maskKey(auth.key)} · status ${me.status}${me.expiresAt ? ` · expires ${me.expiresAt.slice(0, 10)}` : ""}${me.limitActivations ? ` · up to ${me.limitActivations} machines` : ""}`);
  return 0;
}
