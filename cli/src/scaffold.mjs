/* `create`: the starter templates and copying one into a new folder.
 *
 *   templates/shared/…            app code both starters use (brand, data, screens, styles)
 *   templates/<name>/…            the framework's own files (package.json, routes, config)
 *   templates/<name>/template.json  title, the components `add` installs, the dev command
 *
 * A template holds only the buyer's app code — never kit source. The components come in
 * through `init` + `add` like in any other project. Files npm would drop or rename on
 * publish are stored with a leading "_" (`_gitignore`) and renamed on copy. */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { UserError } from "./store.mjs";

export const TEMPLATES_DIR = fileURLToPath(new URL("../templates", import.meta.url));
export const TEMPLATE_NAMES = ["next", "vite"];
const RENAME = { _gitignore: ".gitignore", "_env.example": ".env.example" };

/** A template's manifest: { title, components: string[], dev, port, entry }. */
export function readTemplate(name, root = TEMPLATES_DIR) {
  root ??= TEMPLATES_DIR;
  if (!TEMPLATE_NAMES.includes(name)) throw new UserError(`Unknown template "${name}".`, { hint: `Pick one: ${TEMPLATE_NAMES.map((n) => `--template ${n}`).join(" or ")}.` });
  const file = join(root, name, "template.json");
  if (!existsSync(file)) throw new UserError(`The ${name} template is missing from this copy of the CLI.`, { hint: "Reinstall it: `npx tekhx-ui@latest create …`." });
  return { name, ...JSON.parse(readFileSync(file, "utf8")) };
}

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

/** The files a project gets: shared first, then the template's own (which win on the same path). */
export function templateFiles(name, root = TEMPLATES_DIR) {
  root ??= TEMPLATES_DIR;
  const out = new Map();
  for (const base of [join(root, "shared"), join(root, name)]) {
    if (!existsSync(base)) continue;
    for (const abs of walk(base)) {
      const rel = relative(base, abs).split(sep).join("/");
      if (rel === "template.json") continue;
      const parts = rel.split("/");
      parts[parts.length - 1] = RENAME[parts[parts.length - 1]] ?? parts[parts.length - 1];
      out.set(parts.join("/"), abs);
    }
  }
  return out;
}

/** The folder must be new or empty: a starter never writes over someone's files. */
export function checkTarget(target) {
  if (!existsSync(target)) return;
  if (!statSync(target).isDirectory()) throw new UserError(`${target} is a file, not a folder.`);
  const inside = readdirSync(target).filter((f) => f !== ".git" && f !== ".DS_Store");
  if (inside.length) throw new UserError(`${target} is not empty.`, { hint: "Pick a new folder name — `create` never writes over existing files." });
}

/** A package name npm accepts, from the folder name: "My App" → "my-app". */
export function packageName(dir) {
  const n = basename(dir).toLowerCase().replace(/[^a-z0-9._~-]+/g, "-").replace(/^[-._]+|[-._]+$/g, "");
  return n || "my-app";
}

/** Copy the template into `target`; package.json gets the project's name. Returns the paths written. */
export function writeTemplate(name, target, root = TEMPLATES_DIR) {
  const files = templateFiles(name, root);
  for (const [rel, abs] of files) {
    const out = join(target, rel);
    mkdirSync(dirname(out), { recursive: true });
    let bytes = readFileSync(abs);
    if (rel === "package.json") {
      const pkg = JSON.parse(bytes.toString("utf8"));
      pkg.name = packageName(target);
      bytes = Buffer.from(JSON.stringify(pkg, null, 2) + "\n");
    }
    writeFileSync(out, bytes);
  }
  return [...files.keys()].sort();
}

/** The package manager that ran us (npx → npm, bunx → bun, pnpm dlx → pnpm, yarn dlx → yarn). */
export function packageManager(env = process.env) {
  const ua = env.npm_config_user_agent ?? "";
  for (const pm of ["bun", "pnpm", "yarn"]) if (ua.startsWith(`${pm}/`)) return pm;
  return "npm";
}
