import path from 'node:path'

import sharp from 'sharp'
import { afterEach, describe, expect, it } from 'vitest'

import type { WatermarkDto } from '../../../src/shared/api-watermark'
import { createFilesystemSandbox } from './sandbox'
import { createTempDirTracker, makeFakeApiClient } from './test-support/fixtures'
import { createLumafoilMcpTools, LUMAFOIL_MCP_PROMPTS, readLumafoilResource } from './tools'

const tempDirs = createTempDirTracker()

afterEach(async () => {
  await tempDirs.cleanup()
})

describe('Lumafoil MCP tool, resource, and prompt registry', () => {
  it('registers all 18 tools with accurate MCP safety annotations', async () => {
    const dir = await tempDirs.make('lumafoil-mcp-tools-')
    const sandbox = await createFilesystemSandbox([dir])
    const { client } = makeFakeApiClient()
    const tools = createLumafoilMcpTools({ client, sandbox })

    expect(tools).toHaveLength(18)
    const byName = new Map(tools.map((tool) => [tool.name, tool]))

    expect(byName.get('lumafoil_workspace_info')?.annotations.readOnlyHint).toBe(true)
    expect(byName.get('lumafoil_list_presets')?.annotations.readOnlyHint).toBe(true)
    expect(byName.get('lumafoil_delete_preset')?.annotations.destructiveHint).toBe(true)
    expect(byName.get('lumafoil_delete_photos')?.annotations.destructiveHint).toBe(true)
    expect(byName.get('lumafoil_revoke_share')?.annotations.destructiveHint).toBe(true)
    expect(byName.get('lumafoil_watermark_image')?.annotations.openWorldHint).toBe(false)
    expect(byName.get('lumafoil_watermark_pdf')?.annotations.openWorldHint).toBe(false)
  })

  it('filters presets, executes on-device watermarking inside the sandbox, and rejects escapes', async () => {
    const dir = await tempDirs.make('lumafoil-mcp-exec-')
    const samplePhoto = path.join(dir, 'shoot.png')
    await sharp({
      create: {
        width: 120,
        height: 80,
        channels: 4,
        background: { r: 20, g: 40, b: 80, alpha: 1 },
      },
    })
      .png()
      .toFile(samplePhoto)

    const { client, uploadSpy } = makeFakeApiClient()
    const sandbox = await createFilesystemSandbox([dir])
    const tools = new Map(
      createLumafoilMcpTools({ client, sandbox }).map((tool) => [tool.name, tool]),
    )

    const listPresets = tools.get('lumafoil_list_presets')
    expect(listPresets).toBeDefined()
    const filtered = (await listPresets?.execute({ kind: 'qr' })) as WatermarkDto[]
    expect(filtered).toHaveLength(1)
    expect(filtered[0]?.id).toBe('preset-2')

    const watermarkImage = tools.get('lumafoil_watermark_image')
    const output = (await watermarkImage?.execute({
      inputPath: samplePhoto,
      presetId: 'preset-1',
    })) as { outputPath: string; bytesWritten: number }
    expect(output.outputPath).toContain('shoot-watermarked.png')
    expect(output.bytesWritten).toBeGreaterThan(0)
    expect(uploadSpy).not.toHaveBeenCalled()

    await expect(
      watermarkImage?.execute({
        inputPath: '/etc/hosts',
        presetId: 'preset-1',
      }),
    ).rejects.toThrow(/outside/i)
  })

  it('serves all six lumafoil:// resources and builds both MCP prompts', async () => {
    const { client } = makeFakeApiClient()
    for (const uri of [
      'lumafoil://workspace',
      'lumafoil://presets',
      'lumafoil://presets/preset-1',
      'lumafoil://folders/photo',
      'lumafoil://folders/preset',
      'lumafoil://shares',
    ]) {
      const resource = await readLumafoilResource(client, uri)
      expect(resource.mimeType).toBe('application/json')
      expect(() => {
        JSON.parse(resource.text)
      }).not.toThrow()
    }

    await expect(readLumafoilResource(client, 'lumafoil://unknown')).rejects.toThrow(/Unknown/)

    expect(LUMAFOIL_MCP_PROMPTS.map((prompt) => prompt.name)).toEqual([
      'deliver-client-proofs',
      'audit-brand-presets',
    ])
    const deliver = LUMAFOIL_MCP_PROMPTS[0]?.build({
      inputDir: '/Users/studio/Wedding',
      clientName: 'Taylor Wedding',
    })
    expect(deliver?.[0]?.content.text).toContain('Taylor Wedding')
    expect(deliver?.[0]?.content.text).toContain('/Users/studio/Wedding')
  })
})
