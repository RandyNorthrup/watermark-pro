/**
 * Model Context Protocol server wiring for `@lumafoil/mcp`.
 *
 * Mounts all 18 Lumafoil tools (with MCP safety annotations), 6 `lumafoil://`
 * resources (5 fixed + 1 template), and 2 workflow prompts onto the official
 * `@modelcontextprotocol/sdk` `McpServer`.
 */
import { McpServer, ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'

import type { LumafoilApiClient } from './api-client'
import { MCP_SERVER_INFO } from './constants'
import type { FilesystemSandbox } from './sandbox'
import { createLumafoilMcpTools, LUMAFOIL_MCP_PROMPTS, readLumafoilResource } from './tools'

const STATIC_RESOURCES = [
  {
    name: 'workspace',
    uri: 'lumafoil://workspace',
    description: 'Workspace metadata, active plan tier, capacity, and storage usage.',
  },
  {
    name: 'presets',
    uri: 'lumafoil://presets',
    description: 'Saved watermark presets in the connected Lumafoil workspace.',
  },
  {
    name: 'photo-folders',
    uri: 'lumafoil://folders/photo',
    description: 'Photo gallery folder tree in the connected workspace.',
  },
  {
    name: 'preset-folders',
    uri: 'lumafoil://folders/preset',
    description: 'Saved watermark preset folder tree in the connected workspace.',
  },
  {
    name: 'shares',
    uri: 'lumafoil://shares',
    description: 'Active client share links in the connected workspace.',
  },
] as const

export interface CreateLumafoilMcpServerOptions {
  readonly client: LumafoilApiClient
  readonly sandbox: FilesystemSandbox
  readonly version?: string | undefined
}

function errorMessageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Unexpected Lumafoil MCP error'
}

/** Builds a configured `McpServer` ready to connect to stdio or in-memory transports. */
export function createLumafoilMcpServer(options: CreateLumafoilMcpServerOptions): McpServer {
  const { client, sandbox, version = MCP_SERVER_INFO.version } = options
  const server = new McpServer({ name: MCP_SERVER_INFO.name, version })

  const tools = createLumafoilMcpTools({ client, sandbox })
  for (const tool of tools) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: {
          readOnlyHint: tool.annotations.readOnlyHint,
          destructiveHint: tool.annotations.destructiveHint,
          idempotentHint: tool.annotations.idempotentHint,
          openWorldHint: tool.annotations.openWorldHint,
        },
      },
      async (input: unknown) => {
        try {
          const result = await tool.execute(input)
          return {
            content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
          }
        } catch (error) {
          return {
            isError: true,
            content: [{ type: 'text' as const, text: errorMessageOf(error) }],
          }
        }
      },
    )
  }

  for (const resource of STATIC_RESOURCES) {
    server.registerResource(
      resource.name,
      resource.uri,
      { description: resource.description, mimeType: 'application/json' },
      async (uri) => {
        const result = await readLumafoilResource(client, uri.href)
        return { contents: [result] }
      },
    )
  }

  server.registerResource(
    'preset-by-id',
    new ResourceTemplate('lumafoil://presets/{id}', { list: undefined }),
    {
      description: 'Single saved watermark preset JSON specification by preset ID.',
      mimeType: 'application/json',
    },
    async (uri) => {
      const result = await readLumafoilResource(client, uri.href)
      return { contents: [result] }
    },
  )

  for (const prompt of LUMAFOIL_MCP_PROMPTS) {
    const argsShape: Record<string, z.ZodType<string | undefined>> = {}
    for (const arg of prompt.arguments) {
      const base = z.string().describe(arg.description)
      argsShape[arg.name] = arg.required ? base : base.optional()
    }
    server.registerPrompt(
      prompt.name,
      {
        description: prompt.description,
        argsSchema: argsShape,
      },
      (args) => {
        const normalized: Record<string, string | undefined> = {}
        for (const [key, value] of Object.entries(args)) {
          normalized[key] = typeof value === 'string' ? value : undefined
        }
        return {
          messages: prompt.build(normalized).map((message) => ({
            role: message.role,
            content: { type: message.content.type, text: message.content.text },
          })),
        }
      },
    )
  }

  return server
}
