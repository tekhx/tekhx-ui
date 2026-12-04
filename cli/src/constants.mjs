import { readFileSync } from "node:fs";

/* The two registries. Written into tekhx-ui.json by `init`, so a project shows
   where it installs from; `--registry` / `--pro-registry` override them per command. */

/** Free components, served as static JSON with the docs. */
export const DEFAULT_REGISTRY = "https://ui.tekhx.com/r";
/** Pro components, served by the Tekhx API after a license-key check. */
export const DEFAULT_PRO_REGISTRY = "https://api.tekhx.com/ui-kit";

export const PRICING_URL = "https://ui.tekhx.com/pricing";
/** The docs app: one address per page, `${DOCS_URL}/installation/`. */
export const DOCS_URL = "https://ui.tekhx.com/docs";
export const CONFIG_FILE = "tekhx-ui.json";
/** Header carrying the machine's activation id (from `login`). */
export const ACTIVATION_HEADER = "x-tekhx-activation";
/** The published package's own version (package.json ships in the tarball), so `--version` never drifts. */
export const CLI_VERSION = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
