# `@lumafoil/mcp`

Local stdio [Model Context Protocol (MCP)](https://modelcontextprotocol.io) server for **Lumafoil Pro** and **Team** workspaces.

> **Privacy invariant:** Your photos and PDFs are watermarked on your own device. Raw originals never leave your machine — only watermarked outputs you explicitly choose to save or share are uploaded to Lumafoil.

## Prerequisites

1. A Lumafoil **Pro** or **Team** workspace.
2. A scoped workspace API token created in **Lumafoil -> Settings -> API & Agents** (`lf_live_...`).
3. Node.js 20.9 or newer.

## Quick Setup

### Claude Desktop / Cursor / Antigravity

```json
{
  "mcpServers": {
    "lumafoil": {
      "command": "npx",
      "args": ["-y", "@lumafoil/mcp", "--allowed-dir", "/Users/you/Pictures"],
      "env": {
        "LUMAFOIL_API_TOKEN": "lf_live_..."
      }
    }
  }
}
```

### Claude Code

```bash
claude mcp add lumafoil \
  -e LUMAFOIL_API_TOKEN=lf_live_... \
  -- npx -y @lumafoil/mcp --allowed-dir "/Users/you/Pictures"
```

### Codex CLI

```toml
[mcp_servers.lumafoil]
command = "npx"
args = ["-y", "@lumafoil/mcp", "--allowed-dir", "/Users/you/Pictures"]

[mcp_servers.lumafoil.env]
LUMAFOIL_API_TOKEN = "lf_live_..."
```

## Security Controls

- **Explicit filesystem sandbox (`--allowed-dir` / `LUMAFOIL_ALLOWED_DIRS`):** Every local file path is resolved through `fs.realpath()`. Paths outside approved directories, symlink escapes, and in-place overwrites of source originals (unless `allowOverwrite: true`) are refused fail-closed.
- **No secret leakage:** `LUMAFOIL_API_TOKEN` is read only from the environment, never accepted as a tool argument, and never logged to stdout or stderr.
- **Live server-side authorization:** Every `/api/v1/*` request re-verifies token signature, expiry, revocation, account status, workspace plan, live member role, token scopes, and locked brand presets.
