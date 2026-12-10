/**
 * Authenticated HTTP client for the Lumafoil `/api/v1/*` REST API.
 *
 * The Bearer token is held privately inside the closure, never logged or
 * echoed in error messages, and validated against the deployment origin.
 */
import type { z, ZodType } from 'zod'

import {
  type AssetDto,
  assetDtoSchema,
  assetListResponseSchema,
  photoDeleteResponseSchema,
  type PhotoDto,
  photoDtoSchema,
  photoListResponseSchema,
  type ShareDto,
  shareDtoSchema,
  shareListResponseSchema,
} from '../../../src/shared/api'
import { type V1WorkspaceResponse, v1WorkspaceResponseSchema } from '../../../src/shared/api-tokens'
import {
  type SaveWatermarkRequest,
  type WatermarkDto,
  watermarkDtoSchema,
  watermarkListResponseSchema,
} from '../../../src/shared/api-watermark'
import { type AuditPage, auditPageSchema } from '../../../src/shared/audit'
import {
  type FolderDto,
  type FolderKind,
  folderListSchema,
  type FolderWriteResult,
  folderWriteResultSchema,
} from '../../../src/shared/folders'
import type { McpShareExpiryDays } from './constants'

export class LumafoilApiError extends Error {
  override readonly name = 'LumafoilApiError'
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export interface LumafoilApiClientOptions {
  readonly baseUrl: string
  readonly token: string
  readonly fetchImpl?: typeof fetch | undefined
}

function normalizeBaseUrl(raw: string): string {
  const parsed = new URL(raw)
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('LUMAFOIL_API_URL must use https:// or http://')
  }
  return parsed.origin
}

async function parseError(response: Response): Promise<LumafoilApiError> {
  let code = 'request_failed'
  try {
    const payload = (await response.json()) as { error?: unknown }
    if (typeof payload.error === 'string' && payload.error.length > 0) {
      code = payload.error
    }
  } catch {
    // Non-JSON error body; keep generic code.
  }
  return new LumafoilApiError(
    response.status,
    code,
    `Lumafoil API request failed (${String(response.status)} ${code})`,
  )
}

/** Creates a typed client bound to a single workspace API token. */
export function createLumafoilApiClient(options: LumafoilApiClientOptions) {
  const origin = normalizeBaseUrl(options.baseUrl)
  const token = options.token.trim()
  if (token.length === 0) {
    throw new Error('LUMAFOIL_API_TOKEN is required.')
  }
  const fetchFn = options.fetchImpl ?? globalThis.fetch

  async function requestRaw(path: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers)
    headers.set('authorization', `Bearer ${token}`)
    const response = await fetchFn(`${origin}/api/v1${path}`, {
      ...init,
      headers,
    })
    if (!response.ok) {
      throw await parseError(response)
    }
    return response
  }

  async function requestJson<T>(
    path: string,
    schema: ZodType<T>,
    init: RequestInit = {},
  ): Promise<T> {
    const response = await requestRaw(path, init)
    return schema.parse(await response.json())
  }

  return {
    async getWorkspace(): Promise<V1WorkspaceResponse> {
      return await requestJson('/workspace', v1WorkspaceResponseSchema)
    },

    async listPresets(): Promise<readonly WatermarkDto[]> {
      const result = await requestJson('/presets', watermarkListResponseSchema)
      return result.watermarks
    },

    async getPreset(id: string): Promise<WatermarkDto> {
      return await requestJson(`/presets/${encodeURIComponent(id)}`, watermarkDtoSchema)
    },

    async createPreset(body: SaveWatermarkRequest): Promise<WatermarkDto> {
      return await requestJson('/presets', watermarkDtoSchema, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })
    },

    async updatePreset(id: string, body: SaveWatermarkRequest): Promise<WatermarkDto> {
      return await requestJson(`/presets/${encodeURIComponent(id)}`, watermarkDtoSchema, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })
    },

    async deletePreset(id: string): Promise<void> {
      await requestRaw(`/presets/${encodeURIComponent(id)}`, { method: 'DELETE' })
    },

    async setPresetLock(id: string, isLocked: boolean): Promise<WatermarkDto> {
      return await requestJson(`/presets/${encodeURIComponent(id)}/lock`, watermarkDtoSchema, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ isLocked }),
      })
    },

    async listLogos(): Promise<readonly AssetDto[]> {
      const result = await requestJson('/logos', assetListResponseSchema)
      return result.assets
    },

    async downloadLogo(
      id: string,
    ): Promise<{ readonly bytes: Uint8Array; readonly contentType: string }> {
      const response = await requestRaw(`/logos/${encodeURIComponent(id)}/file`)
      return {
        bytes: new Uint8Array(await response.arrayBuffer()),
        contentType: response.headers.get('content-type') ?? 'application/octet-stream',
      }
    },

    async uploadLogo(input: {
      readonly bytes: Uint8Array
      readonly name: string
      readonly contentType: string
      readonly width: number
      readonly height: number
    }): Promise<AssetDto> {
      const form = new FormData()
      form.append('file', new Blob([input.bytes], { type: input.contentType }), input.name)
      form.append('name', input.name)
      form.append('width', String(input.width))
      form.append('height', String(input.height))
      return await requestJson('/logos', assetDtoSchema, { method: 'POST', body: form })
    },

    async deleteLogo(id: string): Promise<void> {
      await requestRaw(`/logos/${encodeURIComponent(id)}`, { method: 'DELETE' })
    },

    async listFolders(kind: FolderKind): Promise<readonly FolderDto[]> {
      const result = await requestJson(
        `/folders?kind=${encodeURIComponent(kind)}`,
        folderListSchema,
      )
      return result.folders
    },

    async createFolder(input: {
      readonly id: string
      readonly kind: FolderKind
      readonly name: string
      readonly parentId: string | null
    }): Promise<FolderWriteResult> {
      return await requestJson('/folders', folderWriteResultSchema, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      })
    },

    async moveItems(input: {
      readonly kind: FolderKind
      readonly folderId: string | null
      readonly items: readonly {
        readonly id: string
        readonly expectedFolderRevision: number
        readonly expectedFolderVersionId: string | null
      }[]
    }): Promise<FolderWriteResult> {
      return await requestJson('/folders/move', folderWriteResultSchema, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      })
    },

    async listPhotos(params?: {
      readonly cursor?: string | undefined
      readonly query?: string | undefined
      readonly folderId?: string | undefined
    }): Promise<z.infer<typeof photoListResponseSchema>> {
      const search = new URLSearchParams()
      if (params?.cursor !== undefined) search.set('cursor', params.cursor)
      if (params?.query !== undefined) search.set('search', params.query)
      if (params?.folderId !== undefined) search.set('folderId', params.folderId)
      const suffix = search.size > 0 ? `?${search.toString()}` : ''
      return await requestJson(`/photos${suffix}`, photoListResponseSchema)
    },

    async uploadWatermarkedPhoto(input: {
      readonly bytes: Uint8Array
      readonly thumbnailBytes: Uint8Array
      readonly name: string
      readonly contentType: string
      readonly thumbnailContentType: string
      readonly width: number
      readonly height: number
      readonly presetId?: string | undefined
      readonly presetName?: string | undefined
      readonly folderId?: string | null | undefined
    }): Promise<PhotoDto> {
      const form = new FormData()
      form.append('file', new Blob([input.bytes], { type: input.contentType }), input.name)
      form.append(
        'thumbnail',
        new Blob([input.thumbnailBytes], { type: input.thumbnailContentType }),
        'thumbnail.jpg',
      )
      form.append('name', input.name)
      form.append('width', String(input.width))
      form.append('height', String(input.height))
      if (input.presetId !== undefined) form.append('presetId', input.presetId)
      if (input.presetName !== undefined) form.append('presetName', input.presetName)
      if (input.folderId !== undefined && input.folderId !== null) {
        form.append('folderId', input.folderId)
      }
      return await requestJson('/photos', photoDtoSchema, { method: 'POST', body: form })
    },

    async deletePhotos(ids: readonly string[]): Promise<z.infer<typeof photoDeleteResponseSchema>> {
      return await requestJson('/photos/delete', photoDeleteResponseSchema, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ids }),
      })
    },

    async listShares(): Promise<readonly ShareDto[]> {
      const result = await requestJson('/shares', shareListResponseSchema)
      return result.shares
    },

    async createShare(input: {
      readonly title: string
      readonly photoIds: readonly string[]
      readonly expiresInDays?: McpShareExpiryDays | undefined
    }): Promise<ShareDto> {
      return await requestJson('/shares', shareDtoSchema, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      })
    },

    async revokeShare(id: string): Promise<void> {
      await requestRaw(`/shares/${encodeURIComponent(id)}`, { method: 'DELETE' })
    },

    async listAuditLog(params?: {
      readonly cursor?: string | undefined
      readonly action?: string | undefined
      readonly from?: string | undefined
      readonly before?: string | undefined
    }): Promise<AuditPage> {
      const search = new URLSearchParams()
      if (params?.cursor !== undefined) search.set('cursor', params.cursor)
      if (params?.action !== undefined) search.set('action', params.action)
      if (params?.from !== undefined) search.set('from', params.from)
      if (params?.before !== undefined) search.set('before', params.before)
      const suffix = search.size > 0 ? `?${search.toString()}` : ''
      return await requestJson(`/audit${suffix}`, auditPageSchema)
    },
  }
}

export type LumafoilApiClient = ReturnType<typeof createLumafoilApiClient>
