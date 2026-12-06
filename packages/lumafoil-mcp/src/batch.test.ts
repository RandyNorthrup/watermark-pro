import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { LumafoilApiClient } from './api-client'
import { createLogoCache, runWatermarkBatch } from './batch'
import { createFilesystemSandbox } from './sandbox'
import { stubPreset } from './test-support/fixtures'

describe('on-device batch watermarking workflow', () => {
  let root: string

  beforeEach(async () => {
    root = await mkdtemp(path.join(os.tmpdir(), 'lumafoil-mcp-batch-'))
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('watermarks a directory locally and optionally uploads watermarked outputs to create one share link', async () => {
    const shootDir = path.join(root, 'client-shoot')
    await mkdir(shootDir, { recursive: true })
    const sample = await sharp({
      create: { width: 320, height: 240, channels: 3, background: { r: 30, g: 50, b: 80 } },
    })
      .jpeg()
      .toBuffer()
    await writeFile(path.join(shootDir, 'a.jpg'), sample)
    await writeFile(path.join(shootDir, 'b.jpg'), sample)

    let uploadedCount = 0
    const uploadWatermarkedPhoto = vi.fn((input: { name: string }) => {
      uploadedCount += 1
      return Promise.resolve({
        id: `photo-${String(uploadedCount)}`,
        organizationId: 'org-1',
        name: input.name,
        contentType: 'image/jpeg',
        size: 1000,
        width: 320,
        height: 240,
        presetId: 'preset-1',
        presetName: 'Studio Signature',
        folderId: null,
        folderRevision: 0,
        folderVersionId: null,
        createdBy: 'user-1',
        createdAt: '2026-12-05T00:00:00.000Z',
      })
    })
    const createShare = vi.fn((input: { title: string; photoIds: readonly string[] }) =>
      Promise.resolve({
        id: 'share-1',
        organizationId: 'org-1',
        title: input.title,
        url: 'https://lumafoil.com/s/test-token',
        photoIds: [...input.photoIds],
        expiresAt: '2026-12-12T00:00:00.000Z',
        revokedAt: null,
        createdAt: '2026-12-05T00:00:00.000Z',
      }),
    )

    const client = {
      getPreset: vi.fn(() =>
        Promise.resolve(stubPreset({ name: 'Studio Signature', folderId: null })),
      ),
      uploadWatermarkedPhoto,
      createShare,
    } as unknown as LumafoilApiClient

    const sandbox = await createFilesystemSandbox([root])
    const result = await runWatermarkBatch(
      { client, sandbox, logos: createLogoCache(client) },
      {
        inputDir: shootDir,
        presetId: 'preset-1',
        createShareTitle: 'Client Proofs',
        shareExpiresInDays: 7,
      },
    )

    expect(result.processedCount).toBe(2)
    expect(uploadWatermarkedPhoto).toHaveBeenCalledTimes(2)
    expect(createShare).toHaveBeenCalledWith({
      title: 'Client Proofs',
      photoIds: ['photo-1', 'photo-2'],
      expiresInDays: 7,
    })
    expect(result.share?.url).toBe('https://lumafoil.com/s/test-token')
  })

  it('generates collision-free output paths when inputs share a stem under a common format', async () => {
    const shootDir = path.join(root, 'mixed-stems')
    await mkdir(shootDir, { recursive: true })
    const jpgSample = await sharp({
      create: { width: 120, height: 80, channels: 3, background: { r: 20, g: 40, b: 60 } },
    })
      .jpeg()
      .toBuffer()
    const pngSample = await sharp({
      create: {
        width: 120,
        height: 80,
        channels: 4,
        background: { r: 80, g: 40, b: 20, alpha: 1 },
      },
    })
      .png()
      .toBuffer()
    await writeFile(path.join(shootDir, 'photo.jpg'), jpgSample)
    await writeFile(path.join(shootDir, 'photo.png'), pngSample)

    const client = {
      getPreset: vi.fn(() =>
        Promise.resolve(stubPreset({ name: 'Studio Signature', folderId: null })),
      ),
    } as unknown as LumafoilApiClient

    const sandbox = await createFilesystemSandbox([root])
    const result = await runWatermarkBatch(
      { client, sandbox, logos: createLogoCache(client) },
      { inputDir: shootDir, presetId: 'preset-1', format: 'webp' },
    )

    expect(result.processedCount).toBe(2)
    const destinations = result.items.map((item) => path.basename(item.outputPath))
    expect(new Set(destinations).size).toBe(2)
    expect(destinations).toEqual(['photo.webp', 'photo-png.webp'])
  })

  it('rejects batches larger than MAX_BATCH_FILES instead of silently dropping images', async () => {
    const hugeDir = path.join(root, 'too-many')
    await mkdir(hugeDir, { recursive: true })
    await Promise.all(
      Array.from({ length: 201 }, (_, index) =>
        writeFile(path.join(hugeDir, `img-${String(index).padStart(3, '0')}.jpg`), Buffer.alloc(1)),
      ),
    )

    const getPreset = vi.fn()
    const client = { getPreset } as unknown as LumafoilApiClient
    const sandbox = await createFilesystemSandbox([root])

    await expect(
      runWatermarkBatch(
        { client, sandbox, logos: createLogoCache(client) },
        { inputDir: hugeDir, presetId: 'preset-1' },
      ),
    ).rejects.toThrow('exceeding the maximum batch size')
    expect(getPreset).not.toHaveBeenCalled()
  })
})
