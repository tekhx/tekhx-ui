# Tekhx UI — free components

React components for business dashboards: forms, fields, dialogs, menus, tabs, toasts and the pieces every back
office needs. This repository is the **free, MIT-licensed** part of [Tekhx UI](https://ui.tekhx.com): 30
components with their source, their plain HTML + Tailwind version, the `tekhx-ui` CLI and the `tekhx-ui-mcp`
server for AI editors.

[![Listed on mcpservers.org](https://mcpservers.org/badge.svg)](https://mcpservers.org/servers/tekhx/tekhx-ui)
[![Tekhx UI MCP server](https://mcprush.com/badge/tekhx-ui-mcp/card.svg)](https://mcprush.com/to/tekhx-ui-mcp?ref=badge)

**[Live demo](https://ui.tekhx.com/demo/)** — a whole back office built from the kit ·
**[Docs](https://ui.tekhx.com/docs/)** · **[Free components](https://ui.tekhx.com/free/)**

## Use them

The CLI copies a component's source into your project, with everything it depends on. The code is yours to change.

```sh
npx tekhx-ui init                 # in a React project (Vite or Next.js): tokens, base styles, the typeface
npx tekhx-ui add button dialog    # any free component, with its dependencies
npx tekhx-ui init --html          # or the plain HTML + Tailwind version
```

Or copy straight from this repository: `react/components/<name>` plus what its files import from `react/lib` and
`react/styles`.

**AI editors:** `claude mcp add tekhx-ui -- npx -y tekhx-ui-mcp` lets Claude Code (or Cursor, see `mcp/README.md`)
search the components, read their real props and add them for you. Listed in the
[MCP Registry](https://registry.modelcontextprotocol.io) as `io.github.tekhx/tekhx-ui`.

## What's here

| Folder | What |
|---|---|
| `react/` | The free components (`components/`), their shared helpers (`lib/`) and the design tokens (`styles/`) |
| `html/` | The same components as plain HTML + CSS with a small JS layer |
| `cli/` | `tekhx-ui` — [npm](https://www.npmjs.com/package/tekhx-ui) |
| `mcp/` | `tekhx-ui-mcp` — [npm](https://www.npmjs.com/package/tekhx-ui-mcp) |

## The full kit

Tekhx UI Pro adds the screens a business app lives on: a data table with a filter under every column, Excel
import and export and a paged PDF report; 15 printable documents in five designs; line items, approvals, a
permission matrix, record views, charts, a calendar and kanban; app kits for HR, mail and chat; and all 451 Tekhx
icons. It is a one-time licence — see [pricing](https://ui.tekhx.com/pricing/). Pro components are not in this
repository.

## Issues

Bugs in the free components, the CLI or the MCP server: open an issue here. Anything else:
support@tekhx.com.

This repository is generated from the Tekhx UI monorepo for each release; pull requests are read and ported by
hand.
