import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { vi } from 'vitest'

import type { WatermarkDto } from '../../../../src/shared/api-watermark'
import { DEFAULT_TEXT_SPEC } from '../../../../src/shared/watermark'
import type { LumafoilApiClient } from '../api-client'

/** Builds a valid `WatermarkDto` fixture with optional overrides for MCP unit tests. */
export function stubPreset(overrides: Partial<WatermarkDto> = {}): WatermarkDto {
  return {
    id: 'preset-1',
    organizationId: 'org-1',
    name: 'Brand Proof',
    spec: DEFAULT_TEXT_SPEC,
    isLocked: false,
    folderId: 'folder-1',
    folderRevision: 1,
    folderVersionId: null,
    createdBy: 'user-1',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  }
}

/** Creates a temp-directory tracker that cleans up every directory in `afterEach`. */
export function createTempDirTracker() {
  const dirs: string[] = []
  return {
    async make(prefix: string): Promise<string> {
      const dir = await mkdtemp(path.join(os.tmpdir(), prefix))
      dirs.push(dir)
      return dir
    },
    async cleanup(): Promise<void> {
      while (dirs.length > 0) {
        const dir = dirs.pop()
        if (dir !== undefined) {
          await rm(dir, { recursive: true, force: true })
        }
      }
    },
  }
}

/** Builds a fully mocked `LumafoilApiClient` with a spy for `uploadWatermarkedPhoto`. */
export function makeFakeApiClient(): {
  readonly client: LumafoilApiClient
  readonly uploadSpy: ReturnType<typeof vi.fn>
} {
  const uploadSpy = vi.fn()
  const client: LumafoilApiClient = {
    getWorkspace: vi.fn().mockResolvedValue({
      organizationId: 'org-1',
      name: 'Studio',
      plan: 'team',
      role: 'owner',
      scopes: ['workspace:read', 'presets:read'],
      capacity: { photos: 2000, presets: 2000, storageBytes: 10_000_000, members: 10 },
      usage: { count: 2, bytes: 2048, maxCount: 2000, maxBytes: 10_000_000 },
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
    deletePhotos: vi.fn().mockResolvedValue(1),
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
