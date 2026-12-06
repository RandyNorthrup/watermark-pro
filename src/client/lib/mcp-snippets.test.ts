import { describe, expect, it } from 'vitest'

import { buildMcpClientSnippet, MCP_CLIENT_TARGETS } from './mcp-snippets'

describe('MCP client configuration snippets', () => {
  it('generates valid JSON for desktop/IDE hosts and omits LUMAFOIL_API_URL on production origin', () => {
    for (const target of ['claude-desktop', 'cursor', 'antigravity'] as const) {
      const raw = buildMcpClientSnippet({
        target,
        appUrl: 'https://lumafoil.com/app/api',
        allowedDir: '/Users/alice/Pictures',
      })
      const parsed = JSON.parse(raw) as {
        mcpServers: { lumafoil: { command: string; args: string[]; env: Record<string, string> } }
      }
      expect(parsed.mcpServers.lumafoil.command).toBe('npx')
      expect(parsed.mcpServers.lumafoil.args).toEqual([
        '-y',
        '@lumafoil/mcp',
        '--allowed-dir',
        '/Users/alice/Pictures',
      ])
      expect(parsed.mcpServers.lumafoil.env).toEqual({
        LUMAFOIL_API_TOKEN: 'YOUR_LUMAFOIL_API_TOKEN',
      })
    }
  })

  it('includes LUMAFOIL_API_URL on non-production origins and formats CLI/TOML hosts', () => {
    const claudeCode = buildMcpClientSnippet({
      target: 'claude-code',
      appUrl: 'http://localhost:5273',
      token: 'token-value',
    })
    expect(claudeCode).toContain('claude mcp add lumafoil')
    expect(claudeCode).toContain('LUMAFOIL_API_URL=http://localhost:5273')
    expect(claudeCode).toContain('LUMAFOIL_API_TOKEN=token-value')

    const codex = buildMcpClientSnippet({
      target: 'codex',
      appUrl: 'https://lumafoil.com',
      allowedDir: '/Users/alice/Shoots',
    })
    expect(codex).toContain('[mcp_servers.lumafoil]')
    expect(codex).toContain('/Users/alice/Shoots')
    expect(MCP_CLIENT_TARGETS).toHaveLength(5)
  })
})
