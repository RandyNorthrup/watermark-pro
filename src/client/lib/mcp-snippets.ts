/**
 * Ready-to-paste client configuration snippets for Pro and Team users
 * connecting `@lumafoil/mcp` to Claude Desktop, Cursor, Antigravity, Claude
 * Code, and Codex CLI. Never embeds a literal secret by default — callers
 * substitute the one-time secret only inside the post-creation modal.
 */
export const MCP_CLIENT_TARGETS = [
  'claude-desktop',
  'cursor',
  'antigravity',
  'claude-code',
  'codex',
] as const

export type McpClientTarget = (typeof MCP_CLIENT_TARGETS)[number]

const TOKEN_PLACEHOLDER = 'YOUR_LUMAFOIL_API_TOKEN'
const DEFAULT_ALLOWED_DIR = '/path/to/your/photos'

export interface McpSnippetOptions {
  readonly target: McpClientTarget
  readonly appUrl: string
  readonly token?: string | undefined
  readonly allowedDir?: string | undefined
}

function serverConfigObject(appUrl: string, token: string, allowedDir: string) {
  const origin = new URL(appUrl).origin
  const env: Record<string, string> = {
    LUMAFOIL_API_TOKEN: token,
  }
  if (origin !== 'https://lumafoil.com') {
    env['LUMAFOIL_API_URL'] = origin
  }
  return {
    command: 'npx',
    args: ['-y', '@lumafoil/mcp', '--allowed-dir', allowedDir],
    env,
  }
}

function nonEmptyOr(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim() ?? ''
  return trimmed.length > 0 ? trimmed : fallback
}

/** Builds a copy-ready JSON or CLI snippet for the requested MCP host. */
export function buildMcpClientSnippet(options: McpSnippetOptions): string {
  const token = nonEmptyOr(options.token, TOKEN_PLACEHOLDER)
  const allowedDir = nonEmptyOr(options.allowedDir, DEFAULT_ALLOWED_DIR)
  const server = serverConfigObject(options.appUrl, token, allowedDir)

  switch (options.target) {
    case 'claude-desktop':
    case 'cursor':
    case 'antigravity': {
      return JSON.stringify(
        {
          mcpServers: {
            lumafoil: server,
          },
        },
        null,
        2,
      )
    }
    case 'claude-code': {
      const envFlags = Object.entries(server.env)
        .map(([key, value]) => `-e ${key}=${value}`)
        .join(' ')
      return `claude mcp add lumafoil ${envFlags} -- npx -y @lumafoil/mcp --allowed-dir "${allowedDir}"`
    }
    case 'codex': {
      const envLines = Object.entries(server.env)
        .map(([key, value]) => `${key} = ${JSON.stringify(value)}`)
        .join('\n')
      return [
        '[mcp_servers.lumafoil]',
        'command = "npx"',
        `args = ["-y", "@lumafoil/mcp", "--allowed-dir", ${JSON.stringify(allowedDir)}]`,
        '',
        '[mcp_servers.lumafoil.env]',
        envLines,
      ].join('\n')
    }
  }
}
