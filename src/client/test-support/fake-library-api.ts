import { vi } from 'vitest'

import type { AssetDto, PublicConfig } from '../../shared/api'
import {
  saveWatermarkRequestSchema,
  type WatermarkDto,
  watermarkLockRequestSchema,
} from '../../shared/api-watermark'
import { API_ERROR_CODE, HTTP_STATUS } from '../../shared/constants'
import type { FolderDto, FolderWriteResult } from '../../shared/folders'
import { guidanceClaimSchema } from '../../shared/guidance'
import { NO_CLOUD_CONFIG } from './cloud-config'
import { handleFolders } from './fake-folder-api'
import { type FakeGalleryState, handleGallery } from './fake-gallery-api'
import { emptyRecentState, handleRecent, type FakeRecentState } from './fake-recent-api'
import { type FakeShareState, handleShares } from './fake-share-api'
import { handleWorkspaceAccess, type FakeWorkspaceAccessState } from './fake-workspace-access-api'
import { requestUrl } from './request-url'

/**
 * In-memory stand-in for the library routes, installed as `fetch`. It
 * mirrors the Worker's status codes and error envelope so page tests can
 * exercise real query and mutation code paths in jsdom.
 */
export interface FakeLibraryState {
  watermarks: WatermarkDto[]
  assets: AssetDto[]
  /** When set, every request fails with this code. */
  failWith: keyof typeof API_ERROR_CODE | null
  gallery: FakeGalleryState
  shares: FakeShareState
  /** Served from GET /api/config; defaults to every cloud provider off. */
  publicConfig: PublicConfig
  recents: FakeRecentState
  access: FakeWorkspaceAccessState
  folders: FolderDto[]
  folderReceipts: Map<string, { fingerprint: string; value: FolderWriteResult }>
}

const STATUS_BY_CODE: Record<keyof typeof API_ERROR_CODE, number> = {
  notFound: HTTP_STATUS.notFound,
  internalError: HTTP_STATUS.internalServerError,
  invalidConfiguration: HTTP_STATUS.internalServerError,
  unauthenticated: HTTP_STATUS.unauthorized,
  forbidden: HTTP_STATUS.forbidden,
  validation: HTTP_STATUS.badRequest,
  rateLimited: HTTP_STATUS.tooManyRequests,
  conflict: HTTP_STATUS.conflict,
  payloadTooLarge: HTTP_STATUS.payloadTooLarge,
  unsupportedMedia: HTTP_STATUS.unsupportedMediaType,
  quotaExceeded: HTTP_STATUS.badRequest,
  invitationQuotaExceeded: HTTP_STATUS.conflict,
  recentAuthenticationRequired: HTTP_STATUS.forbidden,
  unsupportedUrl: HTTP_STATUS.badRequest,
  strongSignInRequired: HTTP_STATUS.forbidden,
  strongSignInSetupRequired: HTTP_STATUS.conflict,
  planRequired: HTTP_STATUS.forbidden,
}

function readBody(init: RequestInit): string {
  if (typeof init.body !== 'string') {
    throw new TypeError('expected a JSON string body')
  }
  return init.body
}

function formText(form: FormData, key: string): string | null {
  const value = form.get(key)
  return typeof value === 'string' ? value : null
}

function errorResponse(code: keyof typeof API_ERROR_CODE): Response {
  return Response.json({ error: API_ERROR_CODE[code] }, { status: STATUS_BY_CODE[code] })
}

export function makeWatermark(overrides: Partial<WatermarkDto> = {}): WatermarkDto {
  return {
    id: 'wm-1',
    organizationId: 'org-1',
    name: 'Studio signature',
    spec: {
      kind: 'text',
      text: '© Acme Studio',
      fontFamily: 'Inter Variable',
      fontWeight: 600,
      letterSpacing: 0,
      curve: 0,
      effect: 'solid',
      placement: { mode: 'smart' },
      contrast: { mode: 'auto' },
      style: {
        opacity: 0.85,
        rotation: 0,
        scale: 0.22,
        margin: 0.04,
        tiling: { enabled: false, spacing: 1.5 },
        backdrop: { enabled: false, opacity: 0.6 },
      },
    },
    folderId: null,
    folderRevision: 0,
    folderVersionId: null,
    isLocked: false,
    createdBy: 'user-1',
    createdAt: '2026-09-01T10:00:00.000Z',
    updatedAt: '2026-09-02T10:00:00.000Z',
    ...overrides,
  }
}

export function makeAsset(overrides: Partial<AssetDto> = {}): AssetDto {
  return {
    id: 'asset-1',
    organizationId: 'org-1',
    kind: 'logo',
    name: 'Brand mark',
    contentType: 'image/png',
    size: 1234,
    width: 320,
    height: 160,
    createdBy: 'user-1',
    createdAt: '2026-09-01T10:00:00.000Z',
    ...overrides,
  }
}

const ROUTE =
  /^\/api\/orgs\/(?<org>[^/]+)\/(?<resource>watermarks|assets)(?:\/(?<id>[^/]+))?(?<file>\/file|\/lock)?$/

let nextId = 1

function handle(state: FakeLibraryState, url: string, init: RequestInit): Response {
  if (new URL(url, 'http://localhost').pathname === '/api/config') {
    return Response.json(state.publicConfig)
  }
  if (state.failWith !== null) {
    return errorResponse(state.failWith)
  }
  if (
    new URL(url, 'http://localhost').pathname === '/api/me/guidance/claim' &&
    init.method === 'POST'
  ) {
    // General page fixtures represent returning users. Dedicated guidance
    // tests exercise fresh-account claims and visible tips through the API.
    guidanceClaimSchema.parse(JSON.parse(readBody(init)))
    return Response.json({ claimed: false })
  }
  const access = handleWorkspaceAccess(state.access, url, init)
  if (access !== null) return access
  const folders = handleFolders(state, url, init)
  if (folders !== null) return folders
  const recent = handleRecent(state, url, init)
  if (recent !== null) return recent
  const gallery = handleGallery(state.gallery, url, init)
  if (gallery !== null) {
    return gallery
  }
  const shared = handleShares(state.shares, state.gallery, url, init)
  if (shared !== null) {
    return shared
  }
  const method = init.method ?? 'GET'
  const match = ROUTE.exec(new URL(url, 'http://localhost').pathname)
  if (match?.groups === undefined) {
    throw new Error(`unexpected fetch ${method} ${url}`)
  }
  const { resource, id, file } = match.groups
  if (resource === 'watermarks') {
    if (method === 'GET') {
      return Response.json({ watermarks: state.watermarks })
    }
    if (method === 'POST' || method === 'PUT') {
      const parsed = saveWatermarkRequestSchema.safeParse(JSON.parse(readBody(init)))
      if (!parsed.success) {
        return errorResponse('validation')
      }
      if (method === 'POST') {
        nextId += 1
        const created = makeWatermark({
          id: `wm-${String(nextId)}`,
          organizationId: match.groups['org'] ?? 'org-1',
          name: parsed.data.name,
          spec: parsed.data.spec,
          folderId: parsed.data.folderId ?? null,
        })
        state.watermarks.push(created)
        return Response.json(created, { status: HTTP_STATUS.created })
      }
      const index = state.watermarks.findIndex((candidate) => candidate.id === id)
      const existing = state.watermarks[index]
      if (existing === undefined) {
        return errorResponse('notFound')
      }
      const updated = {
        ...existing,
        name: parsed.data.name,
        spec: parsed.data.spec,
        folderId: parsed.data.folderId === undefined ? existing.folderId : parsed.data.folderId,
      }
      state.watermarks[index] = updated
      return Response.json(updated)
    }
    if (method === 'PATCH' && file === '/lock') {
      const parsed = watermarkLockRequestSchema.safeParse(JSON.parse(readBody(init)))
      if (!parsed.success) {
        return errorResponse('validation')
      }
      const index = state.watermarks.findIndex((candidate) => candidate.id === id)
      const existing = state.watermarks[index]
      if (existing === undefined) {
        return errorResponse('notFound')
      }
      const updated = { ...existing, isLocked: parsed.data.isLocked }
      state.watermarks[index] = updated
      return Response.json(updated)
    }
    if (method === 'DELETE') {
      const before = state.watermarks.length
      state.watermarks = state.watermarks.filter((candidate) => candidate.id !== id)
      return state.watermarks.length === before
        ? errorResponse('notFound')
        : new Response(null, { status: HTTP_STATUS.noContent })
    }
  } else if (resource === 'assets') {
    if (method === 'GET' && file !== undefined) {
      return new Response(new Uint8Array([0x89, 0x50]), {
        headers: { 'content-type': 'image/png' },
      })
    }
    if (method === 'GET') {
      return Response.json({ assets: state.assets })
    }
    if (method === 'POST') {
      const form = init.body
      if (!(form instanceof FormData)) {
        return errorResponse('validation')
      }
      const upload = form.get('file')
      if (!(upload instanceof File)) {
        return errorResponse('validation')
      }
      nextId += 1
      const created = makeAsset({
        id: `asset-${String(nextId)}`,
        name: formText(form, 'name') ?? upload.name,
        size: upload.size,
        width: Number(form.get('width')),
        height: Number(form.get('height')),
      })
      state.assets.push(created)
      return Response.json(created, { status: HTTP_STATUS.created })
    }
    if (method === 'DELETE') {
      if (state.watermarks.some((wm) => wm.spec.kind === 'image' && wm.spec.assetId === id)) {
        return errorResponse('conflict')
      }
      state.assets = state.assets.filter((candidate) => candidate.id !== id)
      return new Response(null, { status: HTTP_STATUS.noContent })
    }
  }
  throw new Error(`unhandled ${method} ${url}`)
}

/** Installs the fake as `globalThis.fetch`; returns the mutable state. */
export function installLibraryApi(initial: Partial<FakeLibraryState> = {}): FakeLibraryState {
  const state: FakeLibraryState = {
    watermarks: [],
    assets: [],
    failWith: null,
    gallery: { photos: [], maxBytes: 2 * 1024 * 1024 * 1024, uploadFailsWith: null },
    shares: { shares: [] },
    publicConfig: NO_CLOUD_CONFIG,
    recents: emptyRecentState(),
    access: { links: new Map(), requiresStrongSignIn: new Set(), strongSignInUsers: new Set() },
    folders: [],
    folderReceipts: new Map(),
    ...initial,
  }
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init: RequestInit = {}) =>
      Promise.resolve(handle(state, requestUrl(input), init)),
    ),
  )
  return state
}
