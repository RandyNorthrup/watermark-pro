import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { DEFAULT_TEXT_SPEC } from '../../../src/shared/watermark'
import type { LumafoilApiClient } from './api-client'
import { createLogoCache, runWatermarkBatch } from './batch'
import { createFilesystemSandbox } from './sandbox'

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
        Promise.resolve({
          id: 'preset-1',
          organizationId: 'org-1',
          name: 'Studio Signature',
          spec: DEFAULT_TEXT_SPEC,
          folderId: null,
          folderRevision: 0,
          folderVersionId: null,
          createdBy: 'user-1',
          createdAt: '2026-12-05T00:00:00.000Z',
          updatedAt: '2026-12-05T00:00:00.000Z',
        }),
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
})
