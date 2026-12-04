# tekhx-ui

The CLI for [Tekhx UI](https://ui.tekhx.com) — React components for business dashboards. It copies each
component's source into your project (you own the files), with everything the component needs. No runtime
dependency is added: the components need only React 19.

```sh
npx tekhx-ui init                    # tekhx-ui.json + base styles and the Tekhx Sans font
npx tekhx-ui add button input dialog # copy components in (dependencies included)
npx tekhx-ui list                    # every component, free or Pro; ✓ = installed
npx tekhx-ui diff button             # your copy vs the latest version
```

Then import the stylesheet once at your app root (the CLI prints the exact path):

```ts
import "./tekhx-ui/tekhx-ui.css";
import { Button } from "./tekhx-ui";
```

## Start a new app

```sh
npx tekhx-ui login <license-key>
npx tekhx-ui create my-app --template next   # or --template vite (Vite + React Router)
```

A working business app to build on — sidebar with queue shortcuts, sign-in, dashboard, an invoice table with
record forms in modals, a printable invoice, settings, 404/500, light and dark. `create` copies the app's own
code into a new folder, then runs `init` and `add` for the components it uses (Pro: the license is checked
before anything is written). Your brand lives in one file, `src/brand.tsx`; the data layer in `src/data/store.ts`.

## Your changes are kept

`add` updates files you have not touched and asks before replacing a file you changed. `--yes` answers every
question with the safe default (your file is kept); `--overwrite` replaces your changes.

## Pro components

Free components install without an account. Pro components need a license key
([ui.tekhx.com/pricing](https://ui.tekhx.com/pricing)) — **Tekhx UI** (every Pro component and the icons) or
**Tekhx Icons** (the full icon set: `add icons`, `add icons-svg`).

```sh
npx tekhx-ui login <license-key>   # once per machine; uses one activation of your plan
npx tekhx-ui whoami
npx tekhx-ui logout                # frees this machine's activation
```

The key is stored in `~/.config/tekhx-ui/auth.json` (mode 0600), never in your project.

## Options

| Option | |
|---|---|
| `--dir <path>` | install folder for `init` (default `src/tekhx-ui`, or `tekhx-ui` without `src`) |
| `--yes`, `-y` | no questions |
| `--overwrite` | replace files you changed |
| `--registry <url>` | free registry (default `https://ui.tekhx.com/r`) |
| `--pro-registry <url>` | Pro registry (default `https://api.tekhx.com/ui-kit`) |
| `--cwd <path>` | run as if in that folder |

Colour follows the terminal and is off when `NO_COLOR` is set. Requires Node.js 18.17+.

## Files it writes

```
tekhx-ui.json                 settings + what is installed (commit it)
src/tekhx-ui/
  components/<name>/…         the component sources
  lib/…                       shared helpers they import
  styles/…  fonts/…           tokens, base styles, Tekhx Sans (SIL OFL 1.1, OFL.txt included)
  tekhx-ui.css                generated: every installed stylesheet, in cascade order
  index.ts                    generated: one import path for everything installed
```

Imports between the files are relative, so no path alias is needed.
