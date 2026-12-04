# tekhx-ui-mcp

A [Model Context Protocol](https://modelcontextprotocol.io) server for [Tekhx UI](https://ui.tekhx.com). It lets
Claude Code, Cursor and other AI editors find Tekhx UI components, read their props and examples, and add them
to your project.

## Set up

**Claude Code**

```sh
claude mcp add tekhx-ui -- npx -y tekhx-ui-mcp
```

**Cursor** — `.cursor/mcp.json` (project) or `~/.cursor/mcp.json` (all projects):

```json
{
  "mcpServers": {
    "tekhx-ui": { "command": "npx", "args": ["-y", "tekhx-ui-mcp"] }
  }
}
```

## Tools

| Tool | Input | Returns |
|---|---|---|
| `search_components` | `query`, optional `tier` (`free`/`pro`) | names, titles, tier, one-line description |
| `get_component` | `name` | description, install command, dependencies, props, usage examples |
| `add_component` | `names[]`, `cwd` (project path), optional `overwrite` | runs `npx tekhx-ui add` there (and `init` first if needed) |

Pro components need a license: run `npx tekhx-ui login <key>` once in a terminal — the server uses the same
stored key. Free components work without one.

Options: `--registry <url>` to read another registry. Requires Node.js 18.17+. Speaks MCP over stdio; logs go to
stderr.
