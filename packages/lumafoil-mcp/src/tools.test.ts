import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import sharp from 'sharp'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { WatermarkDto } from '../../../src/shared/api-watermark'
import { DEFAULT_TEXT_SPEC } from '../../../src/shared/watermark'
import type { LumafoilApiClient } from './api-client'
import { createFilesystemSandbox } from './sandbox'
import { createLumafoilMcpTools, LUMAFOIL_MCP_PROMPTS, readLumafoilResource } from './tools'

const tempDirs: string[] = []

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir !== undefined) {
      await rm(dir, { recursive: true, force: true })
    }
  }
})

function stubPreset(overrides: Partial<WatermarkDto> = {}): WatermarkDto {
  return {
    id: 'preset-1',
    organizationId: 'org-1',
    name: 'Brand Proof',
    spec: DEFAULT_TEXT_SPEC,
    folderId: 'folder-1',
    folderRevision: 1,
    folderVersionId: null,
    createdBy: 'user-1',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  }
}

function makeFakeClient(): {
  readonly client: LumafoilApiClient
  readonly uploadSpy: ReturnType<typeof vi.fn>
} {
  const uploadSpy = vi.fn()
  const client: LumafoilApiClient = {
    getWorkspace: vi.fn().mockResolvedValue({
      organization: { id: 'org-1', name: 'Studio', slug: 'studio' },
      plan: 'pro',
      scopes: ['workspace:read', 'presets:read'],
      usage: {
        photos: { count: 2, bytes: 2048, maxCount: 500, maxBytes: 1_000_000 },
        presets: { count: 1, maxCount: 100 },
      },
    }),
    listPresets: vi.fn().mockResolvedValue([
      stubPreset(),
      stubPreset({
        id: 'preset-2',
        name: 'QR Badge',
        folderId: null,
        spec: {
          kind: 'qr',
          content: 'https://lumafoil.com',
          placement: DEFAULT_TEXT_SPEC.placement,
          contrast: DEFAULT_TEXT_SPEC.contrast,
          style: DEFAULT_TEXT_SPEC.style,
        },
      }),
    ]),
    getPreset: vi.fn().mockResolvedValue(stubPreset()),
    createPreset: vi.fn().mockResolvedValue(stubPreset({ id: 'preset-new' })),
    updatePreset: vi.fn().mockResolvedValue(stubPreset({ name: 'Updated' })),
    deletePreset: vi.fn().mockResolvedValue(undefined),
    setPresetLock: vi.fn().mockResolvedValue(stubPreset()),
    listLogos: vi.fn().mockResolvedValue([]),
    downloadLogo: vi.fn().mockResolvedValue({ bytes: new Uint8Array(), contentType: 'image/png' }),
    uploadLogo: vi.fn(),
    deleteLogo: vi.fn().mockResolvedValue(undefined),
    listFolders: vi.fn().mockResolvedValue([]),
    createFolder: vi.fn().mockResolvedValue({ folder: null, items: [] }),
    moveItems: vi.fn().mockResolvedValue({ folder: null, items: [] }),
    listPhotos: vi.fn().mockResolvedValue({ photos: [], nextCursor: null }),
    uploadWatermarkedPhoto: uploadSpy,
    deletePhotos: vi.fn().mockResolvedValue({ deletedIds: ['photo-1'] }),
    listShares: vi.fn().mockResolvedValue([]),
    createShare: vi.fn().mockResolvedValue({
      id: 'share-1',
      title: 'Client Proofs',
      token: 'tok',
      url: 'https://lumafoil.com/s/tok',
      photoCount: 1,
      createdAt: '2026-12-01T00:00:00.000Z',
      expiresAt: '2026-12-08T00:00:00.000Z',
    }),
    revokeShare: vi.fn().mockResolvedValue(undefined),
    listAuditLog: vi.fn().mockResolvedValue({ entries: [], nextCursor: null }),
  }
  return { client, uploadSpy }
}

describe('Lumafoil MCP tool, resource, and prompt registry', () => {
  it('registers all 18 tools with accurate MCP safety annotations', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'lumafoil-mcp-tools-'))
    tempDirs.push(dir)
    const sandbox = await createFilesystemSandbox([dir])
    const { client } = makeFakeClient()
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
    const dir = await mkdtemp(path.join(os.tmpdir(), 'lumafoil-mcp-exec-'))
    tempDirs.push(dir)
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

    const { client, uploadSpy } = makeFakeClient()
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
    const { client } = makeFakeClient()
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
