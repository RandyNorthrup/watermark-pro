/**
 * Public REST API (`/api/v1/*`) for Pro/Team automations and `@lumafoil/mcp`.
 *
 * Every authenticated route uses `requireApiToken` (Bearer-only, 4-way live
 * intersection) plus least-privilege `requireApiScope(...)`, reuses the same
 * stores, upload validators, R2 write fences, and quota enforcement as the SPA,
 * and tags every mutation in `audit_log` with `via: 'api_token'`.
 */
import { type Context, Hono } from 'hono'
import type { ZodType } from 'zod'

import {
  assetDtoSchema,
  assetListResponseSchema,
  assetUploadFieldsSchema,
  type ImageDimensions,
  photoDeleteRequestSchema,
  photoDeleteResponseSchema,
  photoDtoSchema,
  photoListQuerySchema,
  photoListResponseSchema,
  photoUploadFieldsSchema,
  shareCreateRequestSchema,
  shareDtoSchema,
  shareListResponseSchema,
  storageUsageSchema,
} from '../../shared/api'
import { v1WorkspaceResponseSchema } from '../../shared/api-tokens'
import {
  saveWatermarkRequestSchema,
  watermarkDtoSchema,
  watermarkListResponseSchema,
  watermarkLockRequestSchema,
} from '../../shared/api-watermark'
import { auditListQuerySchema, auditPageSchema } from '../../shared/audit'
import {
  AUDIT_PAGE_SIZE,
  HTTP_STATUS,
  MAX_LOGO_BYTES,
  MAX_LOGO_SIDE,
  MAX_PHOTO_BYTES,
  MAX_PHOTO_SIDE,
  MAX_THUMBNAIL_BYTES,
  MILLISECONDS_PER_SECOND,
  PHOTO_PAGE_SIZE,
  SHARE_PATH_PREFIX,
  THUMBNAIL_MAX_SIDE,
} from '../../shared/constants'
import {
  contentMoveSchema,
  FOLDER_POLICY,
  folderCreateSchema,
  folderDeleteSchema,
  folderIdSchema,
  folderListQuerySchema,
  folderListSchema,
  folderUpdateSchema,
  folderWriteResultSchema,
} from '../../shared/folders'
import { workspaceCapacity } from '../../shared/plans'
import type { WatermarkSpec } from '../../shared/watermark'
import { apiTokenAuditMetadata } from '../api-token-policy'
import type { AppContext } from '../app-context'
import { decodeAuditCursor, encodeAuditCursor } from '../audit'
import { assetToDto, auditToDto, photoToDto, shareToDto, watermarkToDto } from '../dto'
import { apiErrors } from '../errors'
import type { FolderWriteContext, FolderWriteOutcome } from '../folder-store'
import { requireApiScope, requireApiToken } from '../middleware/api-token'
import { readJsonBody } from '../request-body'
import { shareTokenSecrets } from '../secrets'
import { NEVER_EXPIRES, signShareToken } from '../share-token'
import type { StoredObject } from '../stores'
import { contentDigest, payloadFingerprint, syncOperationId } from '../sync'
import { persistUpload } from '../upload-lifecycle'
import { UPLOAD_POLICY } from '../upload-store'
import { imageContentDisposition, readImageUpload } from '../uploads'
import { buildV1OpenApiDocument } from './openapi'

const SECONDS_PER_DAY = 86_400
const V1_JSON_LIMIT_BYTES = 131_072
const V1_BINARY_CACHE = 'private, no-store'
const V1_AUDIT_SAMPLE = 20

async function parseBody<T>(c: Context<AppContext>, schema: ZodType<T>): Promise<T> {
  const parsed = schema.safeParse(await readJsonBody(c.req.raw, V1_JSON_LIMIT_BYTES))
  if (!parsed.success) {
    throw apiErrors.validation(parsed.error.issues)
  }
  return parsed.data
}

async function readMultipart(c: Context<AppContext>): Promise<FormData> {
  try {
    return await c.req.raw.formData()
  } catch {
    throw apiErrors.validation('multipart form data expected')
  }
}

async function readImageField(
  form: FormData,
  field: string,
  maxBytes: number,
  maxSide: number,
  claimed?: ImageDimensions,
) {
  const entry = form.get(field)
  if (!(entry instanceof File)) {
    throw apiErrors.validation({ [field]: 'missing' })
  }
  return await readImageUpload(entry, maxBytes, maxSide, claimed)
}

function isBrandAdmin(role: string): boolean {
  return role === 'owner' || role === 'admin'
}

function binaryResponse(stored: StoredObject, contentType: string, fileName: string): Response {
  return new Response(stored.body, {
    status: HTTP_STATUS.ok,
    headers: {
      'content-type': contentType,
      'content-length': String(stored.size),
      'cache-control': V1_BINARY_CACHE,
      vary: 'Authorization',
      'content-disposition': imageContentDisposition(fileName),
    },
  })
}

async function v1FolderContext(
  c: Context<AppContext>,
  operation: string,
  input: unknown,
): Promise<FolderWriteContext> {
  const token = c.get('apiToken')
  return {
    organizationId: token.organizationId,
    actorId: token.userId,
    actorName: token.userName,
    operationId: syncOperationId(c.req.raw) ?? crypto.randomUUID(),
    fingerprint: await payloadFingerprint({
      operation: `v1:${operation}`,
      organizationId: token.organizationId,
      input,
    }),
  }
}

async function assertLogoReferenceOwned(
  c: Context<AppContext>,
  organizationId: string,
  spec: WatermarkSpec,
): Promise<void> {
  if (
    spec.kind === 'image' &&
    (await c.get('services').assets.find(organizationId, spec.assetId)) === null
  ) {
    throw apiErrors.validation({ assetId: 'unknown logo' })
  }
}

async function streamStoredObject(
  c: Context<AppContext>,
  key: string,
  contentType: string | null,
  fileName: string,
): Promise<Response> {
  const stored = await c.get('services').objects.get(key)
  if (stored === null) {
    throw apiErrors.notFound()
  }
  return binaryResponse(stored, contentType ?? stored.contentType, fileName)
}

function folderOutcomeResponse(c: Context<AppContext>, outcome: FolderWriteOutcome) {
  if (outcome.status === 'forbidden') {
    throw apiErrors.forbidden()
  }
  if (outcome.status !== 'applied') {
    throw apiErrors.conflict()
  }
  return c.json(folderWriteResultSchema.parse(outcome.value), HTTP_STATUS.ok)
}

export const v1Routes = new Hono<AppContext>()
  .get('/v1/openapi.json', (c) => {
    const document = buildV1OpenApiDocument(c.get('services').config.APP_URL)
    return c.json(document, HTTP_STATUS.ok)
  })
  .get('/v1/workspace', requireApiToken, requireApiScope('workspace:read'), async (c) => {
    const token = c.get('apiToken')
    const services = c.get('services')
    const [plan, usage] = await Promise.all([
      services.plans.get(token.organizationId),
      services.photos.usage(token.organizationId),
    ])
    const capacity = workspaceCapacity(plan)
    return c.json(
      v1WorkspaceResponseSchema.parse({
        organizationId: token.organizationId,
        name: token.organizationName,
        plan: token.plan,
        role: token.memberRole,
        scopes: [...token.scopes],
        capacity,
        usage: storageUsageSchema.parse({
          ...usage,
          maxBytes: capacity.storageBytes,
          maxCount: capacity.photos,
        }),
      }),
      HTTP_STATUS.ok,
    )
  })
  .get('/v1/presets', requireApiToken, requireApiScope('presets:read'), async (c) => {
    const token = c.get('apiToken')
    const records = await c.get('services').watermarks.listForOrganization(token.organizationId)
    return c.json(
      watermarkListResponseSchema.parse({
        watermarks: records.map((record) => watermarkToDto(record)),
      }),
      HTTP_STATUS.ok,
    )
  })
  .get('/v1/presets/:id', requireApiToken, requireApiScope('presets:read'), async (c) => {
    const token = c.get('apiToken')
    const record = await c.get('services').watermarks.find(token.organizationId, c.req.param('id'))
    if (record === null) {
      throw apiErrors.notFound()
    }
    return c.json(watermarkDtoSchema.parse(watermarkToDto(record)), HTTP_STATUS.ok)
  })
  .post('/v1/presets', requireApiToken, requireApiScope('presets:write'), async (c) => {
    const token = c.get('apiToken')
    const body = await parseBody(c, saveWatermarkRequestSchema)
    const services = c.get('services')
    await assertLogoReferenceOwned(c, token.organizationId, body.spec)
    if (
      body.folderId !== undefined &&
      body.folderId !== null &&
      !(await services.folders.exists(token.organizationId, 'preset', body.folderId))
    ) {
      throw apiErrors.conflict()
    }
    const id = syncOperationId(c.req.raw) ?? crypto.randomUUID()
    const limit = workspaceCapacity(await services.plans.get(token.organizationId)).presets
    const record = await services.watermarks.create(
      {
        id,
        organizationId: token.organizationId,
        name: body.name,
        spec: body.spec,
        createdBy: token.userId,
        folderId: body.folderId ?? null,
      },
      {
        audit: {
          organizationId: token.organizationId,
          actorUserId: token.userId,
          actorName: token.userName,
          action: 'watermark.created',
          targetType: 'watermark',
          targetId: id,
          metadata: apiTokenAuditMetadata(token, { name: body.name, kind: body.spec.kind }),
        },
        maxPresets: limit,
      },
    )
    return c.json(watermarkDtoSchema.parse(watermarkToDto(record)), HTTP_STATUS.created)
  })
  .put('/v1/presets/:id', requireApiToken, requireApiScope('presets:write'), async (c) => {
    const token = c.get('apiToken')
    const presetId = c.req.param('id')
    const body = await parseBody(c, saveWatermarkRequestSchema)
    const services = c.get('services')
    await assertLogoReferenceOwned(c, token.organizationId, body.spec)
    const current = await services.watermarks.find(token.organizationId, presetId)
    if (current?.isLocked === true && !isBrandAdmin(token.memberRole)) {
      throw apiErrors.forbidden()
    }
    const record = await services.watermarks.update(
      token.organizationId,
      presetId,
      { ...body, nextFolderVersionId: syncOperationId(c.req.raw) ?? crypto.randomUUID() },
      {
        organizationId: token.organizationId,
        actorUserId: token.userId,
        actorName: token.userName,
        action: 'watermark.updated',
        targetType: 'watermark',
        targetId: presetId,
        metadata: apiTokenAuditMetadata(token, { name: body.name, kind: body.spec.kind }),
      },
    )
    if (record === null) {
      const existing = await services.watermarks.find(token.organizationId, presetId)
      throw existing === null ? apiErrors.notFound() : apiErrors.conflict()
    }
    return c.json(watermarkDtoSchema.parse(watermarkToDto(record)), HTTP_STATUS.ok)
  })
  .patch('/v1/presets/:id/lock', requireApiToken, requireApiScope('presets:lock'), async (c) => {
    const token = c.get('apiToken')
    const presetId = c.req.param('id')
    const body = await parseBody(c, watermarkLockRequestSchema)
    const record = await c
      .get('services')
      .watermarks.setLocked(token.organizationId, presetId, body.isLocked, {
        organizationId: token.organizationId,
        actorUserId: token.userId,
        actorName: token.userName,
        action: body.isLocked ? 'watermark.locked' : 'watermark.unlocked',
        targetType: 'watermark',
        targetId: presetId,
        metadata: apiTokenAuditMetadata(token, { isLocked: body.isLocked }),
      })
    if (record === null) {
      throw apiErrors.notFound()
    }
    return c.json(watermarkDtoSchema.parse(watermarkToDto(record)), HTTP_STATUS.ok)
  })
  .delete('/v1/presets/:id', requireApiToken, requireApiScope('presets:write'), async (c) => {
    const token = c.get('apiToken')
    const presetId = c.req.param('id')
    const services = c.get('services')
    const existing = await services.watermarks.find(token.organizationId, presetId)
    if (existing === null) {
      throw apiErrors.notFound()
    }
    if (existing.isLocked === true && !isBrandAdmin(token.memberRole)) {
      throw apiErrors.forbidden()
    }
    const isDeleted = await services.watermarks.delete(token.organizationId, presetId, token.userId)
    if (!isDeleted) {
      throw apiErrors.notFound()
    }
    await services.audit.append({
      organizationId: token.organizationId,
      actorUserId: token.userId,
      actorName: token.userName,
      action: 'watermark.deleted',
      targetType: 'watermark',
      targetId: presetId,
      metadata: apiTokenAuditMetadata(token),
    })
    return c.body(null, HTTP_STATUS.noContent)
  })
  .get('/v1/logos', requireApiToken, requireApiScope('logos:read'), async (c) => {
    const token = c.get('apiToken')
    const records = await c.get('services').assets.listForOrganization(token.organizationId, 'logo')
    return c.json(
      assetListResponseSchema.parse({ assets: records.map((record) => assetToDto(record)) }),
      HTTP_STATUS.ok,
    )
  })
  .get('/v1/logos/:id/file', requireApiToken, requireApiScope('logos:read'), async (c) => {
    const token = c.get('apiToken')
    const record = await c.get('services').assets.find(token.organizationId, c.req.param('id'))
    if (record === null) {
      throw apiErrors.notFound()
    }
    return await streamStoredObject(c, record.key, record.contentType, record.name)
  })
  .post('/v1/logos', requireApiToken, requireApiScope('logos:write'), async (c) => {
    const token = c.get('apiToken')
    const services = c.get('services')
    const form = await readMultipart(c)
    const fields = assetUploadFieldsSchema.safeParse({
      name: form.get('name'),
      width: form.get('width'),
      height: form.get('height'),
    })
    if (!fields.success) {
      throw apiErrors.validation(fields.error.issues)
    }
    const upload = await readImageField(form, 'file', MAX_LOGO_BYTES, MAX_LOGO_SIDE, fields.data)
    const id = syncOperationId(c.req.raw) ?? crypto.randomUUID()
    const digest = await contentDigest(upload.bytes)
    const leaseId = crypto.randomUUID()
    const key = `org/${token.organizationId}/logos/${id}/${leaseId}/${digest}`
    const fingerprint = await payloadFingerprint({
      digest,
      ...fields.data,
      width: upload.width,
      height: upload.height,
    })
    const value = {
      id,
      organizationId: token.organizationId,
      kind: 'logo' as const,
      name: fields.data.name,
      key,
      contentType: upload.contentType,
      size: upload.bytes.byteLength,
      width: upload.width,
      height: upload.height,
      createdBy: token.userId,
    }
    const outcome = await persistUpload(
      services,
      {
        id: leaseId,
        uploadId: id,
        organizationId: token.organizationId,
        kind: 'logo',
        userId: token.userId,
        fingerprint,
        keys: [key],
        bytes: upload.bytes.byteLength,
        expiresAt: new Date(Date.now() + UPLOAD_POLICY.leaseMs),
      },
      { kind: 'logo', value },
      {
        organizationId: token.organizationId,
        actorUserId: token.userId,
        actorName: token.userName,
        action: 'asset.uploaded',
        targetType: 'asset',
        targetId: id,
        metadata: apiTokenAuditMetadata(token, {
          name: value.name,
          contentType: upload.contentType,
          size: value.size,
        }),
      },
      [{ key, bytes: upload.bytes, contentType: upload.contentType }],
    )
    const record = await services.assets.find(token.organizationId, id)
    if (record === null) {
      throw apiErrors.retryLater()
    }
    return c.json(
      assetDtoSchema.parse(assetToDto(record)),
      outcome === 'created' ? HTTP_STATUS.created : HTTP_STATUS.ok,
    )
  })
  .delete('/v1/logos/:id', requireApiToken, requireApiScope('logos:write'), async (c) => {
    const token = c.get('apiToken')
    const services = c.get('services')
    const logoId = c.req.param('id')
    const existing = await services.assets.find(token.organizationId, logoId)
    if (existing === null) {
      throw apiErrors.notFound()
    }
    const isDeleted = await services.assets.delete(token.organizationId, logoId)
    if (!isDeleted) {
      throw apiErrors.notFound()
    }
    await services.objects.delete(existing.key)
    await services.audit.append({
      organizationId: token.organizationId,
      actorUserId: token.userId,
      actorName: token.userName,
      action: 'asset.deleted',
      targetType: 'asset',
      targetId: logoId,
      metadata: apiTokenAuditMetadata(token, { name: existing.name }),
    })
    return c.body(null, HTTP_STATUS.noContent)
  })
  .get('/v1/folders', requireApiToken, requireApiScope('folders:read'), async (c) => {
    const token = c.get('apiToken')
    const query = folderListQuerySchema.safeParse(c.req.query())
    if (!query.success) {
      throw apiErrors.validation(query.error.issues)
    }
    const folders = await c
      .get('services')
      .folders.list(token.organizationId, token.userId, query.data.kind)
    if (folders === null) {
      throw apiErrors.forbidden()
    }
    return c.json(folderListSchema.parse({ folders }), HTTP_STATUS.ok)
  })
  .post('/v1/folders', requireApiToken, requireApiScope('folders:write'), async (c) => {
    const input = await parseBody(c, folderCreateSchema)
    const outcome = await c
      .get('services')
      .folders.create(await v1FolderContext(c, 'create', input), input)
    return folderOutcomeResponse(c, outcome)
  })
  .patch('/v1/folders/:id', requireApiToken, requireApiScope('folders:write'), async (c) => {
    const id = folderIdSchema.safeParse(c.req.param('id'))
    if (!id.success) {
      throw apiErrors.validation('Invalid folder ID')
    }
    const input = await parseBody(c, folderUpdateSchema)
    const outcome = await c
      .get('services')
      .folders.update(await v1FolderContext(c, 'update', { id: id.data, ...input }), id.data, input)
    return folderOutcomeResponse(c, outcome)
  })
  .delete('/v1/folders/:id', requireApiToken, requireApiScope('folders:write'), async (c) => {
    const id = folderIdSchema.safeParse(c.req.param('id'))
    if (!id.success) {
      throw apiErrors.validation('Invalid folder ID')
    }
    const parsed = folderDeleteSchema.safeParse(
      await readJsonBody(c.req.raw, FOLDER_POLICY.requestBytes),
    )
    if (!parsed.success) {
      throw apiErrors.validation(parsed.error.issues)
    }
    const outcome = await c
      .get('services')
      .folders.delete(
        await v1FolderContext(c, 'delete', { id: id.data, ...parsed.data }),
        id.data,
        parsed.data.expectedRevision,
        parsed.data.expectedVersionId,
      )
    return folderOutcomeResponse(c, outcome)
  })
  .post('/v1/folders/move', requireApiToken, requireApiScope('folders:write'), async (c) => {
    const input = await parseBody(c, contentMoveSchema)
    const outcome = await c
      .get('services')
      .folders.moveContent(await v1FolderContext(c, 'move', input), input)
    return folderOutcomeResponse(c, outcome)
  })
  .get('/v1/photos', requireApiToken, requireApiScope('photos:read'), async (c) => {
    const token = c.get('apiToken')
    const query = photoListQuerySchema.safeParse(c.req.query())
    if (!query.success) {
      throw apiErrors.validation(query.error.issues)
    }
    const page = await c.get('services').photos.list(token.organizationId, {
      ...query.data,
      folderId: query.data.folderId === 'root' ? null : query.data.folderId,
      limit: PHOTO_PAGE_SIZE,
    })
    return c.json(
      photoListResponseSchema.parse({
        photos: page.photos.map((record) => photoToDto(record)),
        nextCursor: page.nextCursor,
      }),
      HTTP_STATUS.ok,
    )
  })
  .get('/v1/photos/:id/file', requireApiToken, requireApiScope('photos:read'), async (c) => {
    const token = c.get('apiToken')
    const record = await c.get('services').photos.find(token.organizationId, c.req.param('id'))
    if (record === null) {
      throw apiErrors.notFound()
    }
    return await streamStoredObject(c, record.key, record.contentType, record.name)
  })
  .get('/v1/photos/:id/thumbnail', requireApiToken, requireApiScope('photos:read'), async (c) => {
    const token = c.get('apiToken')
    const record = await c.get('services').photos.find(token.organizationId, c.req.param('id'))
    if (record === null) {
      throw apiErrors.notFound()
    }
    return await streamStoredObject(c, record.thumbnailKey, null, `${record.name}-thumbnail`)
  })
  .post('/v1/photos', requireApiToken, requireApiScope('photos:write'), async (c) => {
    const token = c.get('apiToken')
    const services = c.get('services')
    const form = await readMultipart(c)
    const rawPhotoFields = {
      name: form.get('name'),
      width: form.get('width'),
      height: form.get('height'),
      presetId: form.get('presetId') ?? undefined,
      folderId: form.get('folderId') ?? null,
    }
    const fields = photoUploadFieldsSchema.safeParse(rawPhotoFields)
    if (!fields.success) {
      throw apiErrors.validation(fields.error.issues)
    }
    const targetFolderId = fields.data.folderId
    if (
      targetFolderId !== null &&
      !(await services.folders.exists(token.organizationId, 'photo', targetFolderId))
    ) {
      throw apiErrors.conflict()
    }
    const [photo, thumbnail] = await Promise.all([
      readImageField(form, 'file', MAX_PHOTO_BYTES, MAX_PHOTO_SIDE, fields.data),
      readImageField(form, 'thumbnail', MAX_THUMBNAIL_BYTES, THUMBNAIL_MAX_SIDE),
    ])
    const preset =
      fields.data.presetId === undefined
        ? null
        : await services.watermarks.find(token.organizationId, fields.data.presetId)
    const id = syncOperationId(c.req.raw) ?? crypto.randomUUID()
    const leaseId = crypto.randomUUID()
    const [photoDigest, thumbDigest] = await Promise.all([
      contentDigest(photo.bytes),
      contentDigest(thumbnail.bytes),
    ])
    const key = `org/${token.organizationId}/photos/${id}/${leaseId}/${photoDigest}`
    const thumbnailKey = `org/${token.organizationId}/thumbnails/${id}/${leaseId}/${thumbDigest}`
    const { folderId, ...legacyFields } = fields.data
    const fingerprint = await payloadFingerprint({
      digest: photoDigest,
      thumbnailDigest: thumbDigest,
      ...legacyFields,
      width: photo.width,
      height: photo.height,
      ...(folderId !== null && { folderId }),
      presetId: preset?.id ?? null,
    })
    const value = {
      id,
      organizationId: token.organizationId,
      name: fields.data.name,
      key,
      thumbnailKey,
      contentType: photo.contentType,
      size: photo.bytes.byteLength,
      thumbnailSize: thumbnail.bytes.byteLength,
      width: photo.width,
      height: photo.height,
      presetId: preset?.id ?? null,
      presetName: preset?.name ?? null,
      folderId,
      folderRevision: 0,
      createdBy: token.userId,
    }
    const outcome = await persistUpload(
      services,
      {
        id: leaseId,
        uploadId: id,
        organizationId: token.organizationId,
        kind: 'photo',
        userId: token.userId,
        fingerprint,
        keys: [key, thumbnailKey],
        bytes: photo.bytes.byteLength + thumbnail.bytes.byteLength,
        expiresAt: new Date(Date.now() + UPLOAD_POLICY.leaseMs),
      },
      { kind: 'photo', value },
      {
        organizationId: token.organizationId,
        actorUserId: token.userId,
        actorName: token.userName,
        action: 'photo.saved',
        targetType: 'photo',
        targetId: id,
        metadata: apiTokenAuditMetadata(token, {
          name: fields.data.name,
          size: photo.bytes.byteLength,
        }),
      },
      [
        { key, bytes: photo.bytes, contentType: photo.contentType },
        { key: thumbnailKey, bytes: thumbnail.bytes, contentType: thumbnail.contentType },
      ],
    )
    const record = await services.photos.find(token.organizationId, id)
    if (record === null) {
      throw apiErrors.retryLater()
    }
    return c.json(
      photoDtoSchema.parse(photoToDto(record)),
      outcome === 'created' ? HTTP_STATUS.created : HTTP_STATUS.ok,
    )
  })
  .post('/v1/photos/delete', requireApiToken, requireApiScope('photos:delete'), async (c) => {
    const token = c.get('apiToken')
    const services = c.get('services')
    const body = await parseBody(c, photoDeleteRequestSchema)
    const records = await services.photos.findMany(token.organizationId, body.ids)
    const deleted = await services.photos.deleteMany(
      token.organizationId,
      records.map((record) => record.id),
    )
    await Promise.all(
      records.flatMap((record) => [
        services.objects.delete(record.key),
        services.objects.delete(record.thumbnailKey),
      ]),
    )
    if (deleted > 0) {
      await services.audit.append({
        organizationId: token.organizationId,
        actorUserId: token.userId,
        actorName: token.userName,
        action: 'photo.deleted',
        targetType: 'photo',
        ...(records[0] !== undefined && { targetId: records[0].id }),
        metadata: apiTokenAuditMetadata(token, {
          count: deleted,
          ids: records.slice(0, V1_AUDIT_SAMPLE).map((record) => record.id),
        }),
      })
    }
    return c.json(photoDeleteResponseSchema.parse({ deleted }), HTTP_STATUS.ok)
  })
  .get('/v1/shares', requireApiToken, requireApiScope('shares:read'), async (c) => {
    const token = c.get('apiToken')
    const { shares, config } = c.get('services')
    const records = await shares.listForOrganization(token.organizationId)
    const dtos = await Promise.all(
      records.map(async (record) => {
        const signed = await signShareToken(shareTokenSecrets(config).signing, {
          id: record.id,
          expiresAt: record.expiresAt,
        })
        const url = new URL(`${SHARE_PATH_PREFIX}${signed}`, config.APP_URL).href
        return shareDtoSchema.parse(shareToDto(record, url))
      }),
    )
    return c.json(shareListResponseSchema.parse({ shares: dtos }), HTTP_STATUS.ok)
  })
  .post('/v1/shares', requireApiToken, requireApiScope('shares:write'), async (c) => {
    const token = c.get('apiToken')
    const services = c.get('services')
    const body = await parseBody(c, shareCreateRequestSchema)
    const owned = await services.photos.findMany(token.organizationId, body.photoIds)
    if (owned.length !== body.photoIds.length) {
      throw apiErrors.validation({ photoIds: 'every photo must belong to the workspace' })
    }
    const expiresAt =
      body.expiresInDays === undefined
        ? NEVER_EXPIRES
        : Math.floor(Date.now() / MILLISECONDS_PER_SECOND) + body.expiresInDays * SECONDS_PER_DAY
    const record = await services.shares.create({
      id: crypto.randomUUID(),
      organizationId: token.organizationId,
      title: body.title,
      photoIds: body.photoIds,
      expiresAt,
      createdBy: token.userId,
    })
    await services.audit.append({
      organizationId: token.organizationId,
      actorUserId: token.userId,
      actorName: token.userName,
      action: 'share.created',
      targetType: 'share',
      targetId: record.id,
      metadata: apiTokenAuditMetadata(token, {
        title: record.title,
        photoCount: record.photoIds.length,
        expiresAt: record.expiresAt,
      }),
    })
    const signed = await signShareToken(shareTokenSecrets(services.config).signing, {
      id: record.id,
      expiresAt: record.expiresAt,
    })
    const url = new URL(`${SHARE_PATH_PREFIX}${signed}`, services.config.APP_URL).href
    return c.json(shareDtoSchema.parse(shareToDto(record, url)), HTTP_STATUS.created)
  })
  .delete('/v1/shares/:id', requireApiToken, requireApiScope('shares:write'), async (c) => {
    const token = c.get('apiToken')
    const services = c.get('services')
    const shareId = c.req.param('id')
    const revoked = await services.shares.revoke(token.organizationId, shareId)
    if (revoked === null) {
      throw apiErrors.notFound()
    }
    await services.audit.append({
      organizationId: token.organizationId,
      actorUserId: token.userId,
      actorName: token.userName,
      action: 'share.revoked',
      targetType: 'share',
      targetId: shareId,
      metadata: apiTokenAuditMetadata(token),
    })
    return c.body(null, HTTP_STATUS.noContent)
  })
  .get('/v1/audit', requireApiToken, requireApiScope('audit:read'), async (c) => {
    const token = c.get('apiToken')
    const query = auditListQuerySchema.safeParse(c.req.query())
    if (!query.success) {
      throw apiErrors.validation(query.error.issues)
    }
    const after = query.data.cursor === undefined ? undefined : decodeAuditCursor(query.data.cursor)
    if (after === null) {
      throw apiErrors.validation({ cursor: 'invalid' })
    }
    const page = await c.get('services').audit.listForOrganization(token.organizationId, {
      action: query.data.action,
      from: query.data.from === undefined ? undefined : new Date(query.data.from),
      before: query.data.before === undefined ? undefined : new Date(query.data.before),
      after,
      limit: AUDIT_PAGE_SIZE,
    })
    const entries = page.records.map((record) => auditToDto(record))
    const nextCursor = page.next === null ? null : encodeAuditCursor(page.next)
    return c.json(auditPageSchema.parse({ entries, nextCursor }), HTTP_STATUS.ok)
  })
