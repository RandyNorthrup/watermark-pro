import { stat } from 'node:fs/promises'
import path from 'node:path'

import { Client } from '@modelcontextprotocol/sdk/client'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import sharp from 'sharp'
import { afterEach, describe, expect, it } from 'vitest'

import { parseCliArgs } from './cli'
import { createFilesystemSandbox } from './sandbox'
import { createLumafoilMcpServer } from './server'
import { createTempDirTracker, makeFakeApiClient } from './test-support/fixtures'

const tempDirs = createTempDirTracker()
const EXPECTED_TOOL_COUNT = 18
const IMAGE_SIDE = 120

afterEach(async () => {
  await tempDirs.cleanup()
})

describe('createLumafoilMcpServer (MCP JSON-RPC protocol)', () => {
  it('exposes all 18 tools, 6 resources, and 2 prompts and watermarks locally without uploading originals', async () => {
    const dir = await tempDirs.make('lumafoil-mcp-server-')
    const inputPath = path.join(dir, 'sample.png')
    const outputPath = path.join(dir, 'sample-proof.png')
    await sharp({
      create: {
        width: IMAGE_SIDE,
        height: IMAGE_SIDE,
        channels: 4,
        background: { r: 24, g: 48, b: 96, alpha: 1 },
      },
    })
      .png()
      .toFile(inputPath)

    const { client: apiClient, uploadSpy } = makeFakeApiClient()
    const sandbox = await createFilesystemSandbox([dir])
    const server = createLumafoilMcpServer({ client: apiClient, sandbox })
    const mcpClient = new Client({ name: 'test-agent', version: '1.0.0' })
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()

    await Promise.all([server.connect(serverTransport), mcpClient.connect(clientTransport)])

    try {
      const { tools } = await mcpClient.listTools()
      expect(tools).toHaveLength(EXPECTED_TOOL_COUNT)
      const photoDeletionTool = tools.find((entry) => entry.name === 'lumafoil_delete_photos')
      expect(photoDeletionTool?.annotations?.destructiveHint).toBe(true)
      const listTool = tools.find((entry) => entry.name === 'lumafoil_list_presets')
      expect(listTool?.annotations?.readOnlyHint).toBe(true)

      const { resources } = await mcpClient.listResources()
      expect(resources.map((entry) => entry.uri)).toEqual(
        expect.arrayContaining([
          'lumafoil://workspace',
          'lumafoil://presets',
          'lumafoil://folders/photo',
          'lumafoil://folders/preset',
          'lumafoil://shares',
        ]),
      )
      const { resourceTemplates } = await mcpClient.listResourceTemplates()
      expect(resourceTemplates.map((entry) => entry.uriTemplate)).toContain(
        'lumafoil://presets/{id}',
      )

      const workspaceResource = await mcpClient.readResource({ uri: 'lumafoil://workspace' })
      expect(workspaceResource.contents[0]).toMatchObject({
        uri: 'lumafoil://workspace',
        mimeType: 'application/json',
      })

      const presetResource = await mcpClient.readResource({ uri: 'lumafoil://presets/preset-1' })
      expect(presetResource.contents[0]).toMatchObject({
        uri: 'lumafoil://presets/preset-1',
        mimeType: 'application/json',
      })

      const { prompts } = await mcpClient.listPrompts()
      expect(prompts.map((entry) => entry.name)).toEqual([
        'deliver-client-proofs',
        'audit-brand-presets',
      ])
      const proofPrompt = await mcpClient.getPrompt({
        name: 'deliver-client-proofs',
        arguments: { inputDir: dir, clientName: 'Acme Shoot' },
      })
      expect(proofPrompt.messages).toHaveLength(1)

      const watermarkResult = await mcpClient.callTool({
        name: 'lumafoil_watermark_image',
        arguments: {
          inputPath,
          outputPath,
          presetId: 'preset-1',
          format: 'png',
          saveToGallery: false,
        },
      })
      expect(watermarkResult.isError).not.toBe(true)
      const outputStats = await stat(outputPath)
      expect(outputStats.size).toBeGreaterThan(0)
      expect(uploadSpy).not.toHaveBeenCalled()

      const escapeAttempt = await mcpClient.callTool({
        name: 'lumafoil_watermark_image',
        arguments: {
          inputPath: '/etc/passwd',
          outputPath,
          presetId: 'preset-1',
          format: 'png',
          saveToGallery: false,
        },
      })
      expect(escapeAttempt.isError).toBe(true)
    } finally {
      await Promise.all([mcpClient.close(), server.close()])
    }
  })
})

describe('parseCliArgs', () => {
  it('parses repeatable --allowed-dir flags, env dirs, and API URL overrides', () => {
    const config = parseCliArgs(
      ['--allowed-dir', '/tmp/a', '--allowed-dir=/tmp/b', '--api-url', 'http://localhost:5273'],
      {
        LUMAFOIL_API_TOKEN: 'lf_test_token_value',
        LUMAFOIL_ALLOWED_DIRS: `/tmp/c${path.delimiter}/tmp/d`,
      },
    )
    expect(config).toEqual({
      apiUrl: 'http://localhost:5273',
      token: 'lf_test_token_value',
      allowedDirs: ['/tmp/c', '/tmp/d', '/tmp/a', '/tmp/b'],
    })
  })

  it('rejects missing credentials, missing directories, and unknown flags', () => {
    expect(() => parseCliArgs(['--allowed-dir', '/tmp/a'], {})).toThrow(/LUMAFOIL_API_TOKEN/)
    expect(() => parseCliArgs([], { LUMAFOIL_API_TOKEN: 'lf_test_token_value' })).toThrow(
      /--allowed-dir/,
    )
    expect(() =>
      parseCliArgs(['--bogus'], {
        LUMAFOIL_API_TOKEN: 'lf_test_token_value',
        LUMAFOIL_ALLOWED_DIRS: '/tmp/a',
      }),
    ).toThrow(/Unknown option/)
  })
})
