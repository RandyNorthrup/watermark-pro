/**
 * CLI entrypoint for `@lumafoil/mcp` (`npx -y @lumafoil/mcp --allowed-dir <path>`).
 *
 * Strict stdio hygiene: `process.stdout` carries ONLY MCP JSON-RPC frames;
 * startup errors and diagnostics write exclusively to `process.stderr`.
 */
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'

import { createLumafoilApiClient } from './api-client'
import { MCP_SERVER_INFO } from './constants'
import { createFilesystemSandbox } from './sandbox'
import { createLumafoilMcpServer } from './server'

const FLAG_ALLOWED_DIR = '--allowed-dir'
const FLAG_API_URL = '--api-url'

export interface ParsedCliConfig {
  readonly apiUrl: string
  readonly token: string
  readonly allowedDirs: readonly string[]
}

function splitEnvDirs(raw: string | undefined): string[] {
  return raw === undefined || raw.trim().length === 0
    ? []
    : raw
        .split(path.delimiter)
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0)
}

/** Parses CLI flags and environment variables into a validated server config. */
export function parseCliArgs(
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
): ParsedCliConfig {
  const allowedDirs: string[] = splitEnvDirs(env['LUMAFOIL_ALLOWED_DIRS'])
  let apiUrl = env['LUMAFOIL_API_URL']?.trim() ?? MCP_SERVER_INFO.defaultApiUrl
  if (apiUrl.length === 0) {
    apiUrl = MCP_SERVER_INFO.defaultApiUrl
  }

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === FLAG_ALLOWED_DIR) {
      const next = argv[index + 1]
      if (next === undefined || next.startsWith('--')) {
        throw new Error(`${FLAG_ALLOWED_DIR} requires a directory path`)
      }
      allowedDirs.push(next)
      index += 1
    } else if (arg?.startsWith(`${FLAG_ALLOWED_DIR}=`) === true) {
      const value = arg.slice(FLAG_ALLOWED_DIR.length + 1).trim()
      if (value.length === 0) {
        throw new Error(`${FLAG_ALLOWED_DIR} requires a non-empty directory path`)
      }
      allowedDirs.push(value)
    } else if (arg === FLAG_API_URL) {
      const next = argv[index + 1]
      if (next === undefined || next.startsWith('--')) {
        throw new Error(`${FLAG_API_URL} requires an origin URL`)
      }
      apiUrl = next
      index += 1
    } else if (arg?.startsWith(`${FLAG_API_URL}=`) === true) {
      const value = arg.slice(FLAG_API_URL.length + 1).trim()
      if (value.length === 0) {
        throw new Error(`${FLAG_API_URL} requires a non-empty origin URL`)
      }
      apiUrl = value
    } else if (arg !== undefined) {
      throw new Error(`Unknown option: ${arg}`)
    }
  }

  const token = env['LUMAFOIL_API_TOKEN']?.trim() ?? ''
  if (token.length === 0) {
    throw new Error('LUMAFOIL_API_TOKEN environment variable is required')
  }
  if (allowedDirs.length === 0) {
    throw new Error(
      'At least one --allowed-dir <path> flag or LUMAFOIL_ALLOWED_DIRS directory is required',
    )
  }

  return { apiUrl, token, allowedDirs }
}

export interface RunCliOptions {
  readonly argv?: readonly string[] | undefined
  readonly env?: Readonly<Record<string, string | undefined>> | undefined
}

/** Starts the stdio MCP server using the provided argv and environment. */
export async function runCli(options: RunCliOptions = {}): Promise<void> {
  const argv = options.argv ?? process.argv.slice(2)
  const env = options.env ?? process.env
  const config = parseCliArgs(argv, env)
  const sandbox = await createFilesystemSandbox(config.allowedDirs)
  const client = createLumafoilApiClient({ baseUrl: config.apiUrl, token: config.token })
  const server = createLumafoilMcpServer({ client, sandbox })
  const transport = new StdioServerTransport()
  await server.connect(transport)
}

const invokedPath = process.argv[1]
if (invokedPath !== undefined && import.meta.url === pathToFileURL(invokedPath).href) {
  try {
    await runCli()
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    process.stderr.write(`lumafoil-mcp: ${message}\n`)
    process.exitCode = 1
  }
}
