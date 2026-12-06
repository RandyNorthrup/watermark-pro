/** Validated IndexedDB records. Blobs stay as structured data, never JSON strings. */
import { z } from 'zod'

import { assetDtoSchema, photoDtoSchema } from '../../shared/api'
import { saveWatermarkRequestSchema, watermarkDtoSchema } from '../../shared/api-watermark'
import {
  contentPlacementSchema,
  folderDtoSchema,
  folderIdSchema,
  folderRevisionSchema,
} from '../../shared/folders'
import { syncOperationIdSchema } from '../../shared/sync'

/**
 * Built on first parse, not at import: the offline store loads with every app
 * page, and its schemas were part of the boot cost on phones
 * (production-readiness §1a).
 */
function buildOfflineSchemas() {
  const blobSchema = z.instanceof(Blob)
  const presetCreateSchema = z.object({
    kind: z.literal('preset-create'),
    preset: watermarkDtoSchema,
  })
  const presetUpdateSchema = z.object({
    kind: z.literal('preset-update'),
    preset: watermarkDtoSchema,
    body: saveWatermarkRequestSchema,
  })
  const presetDeleteSchema = z.object({ kind: z.literal('preset-delete'), presetId: z.string() })
  const photoUploadSchema = z.object({
    kind: z.literal('photo-upload'),
    photo: photoDtoSchema,
    blob: blobSchema,
    thumbnail: blobSchema,
  })
  const photoDeleteSchema = z.object({
    kind: z.literal('photo-delete'),
    photoIds: z.array(z.string()),
  })
  const logoUploadSchema = z.object({
    kind: z.literal('logo-upload'),
    asset: assetDtoSchema,
    blob: blobSchema,
  })
  const logoDeleteSchema = z.object({ kind: z.literal('logo-delete'), assetId: z.string() })
  const folderCreateSchema = z.object({ kind: z.literal('folder-create'), folder: folderDtoSchema })
  const folderUpdateSchema = z.object({
    kind: z.literal('folder-update'),
    folder: folderDtoSchema,
    expectedRevision: folderRevisionSchema,
    expectedVersionId: folderIdSchema,
  })
  const folderDeleteSchema = z.object({ kind: z.literal('folder-delete'), folder: folderDtoSchema })
  const photoMoveSchema = z.object({
    kind: z.literal('photo-move'),
    photos: z.array(photoDtoSchema),
    placements: z.array(contentPlacementSchema),
    folderId: folderIdSchema.nullable(),
  })
  const presetMoveSchema = z.object({
    kind: z.literal('preset-move'),
    presets: z.array(watermarkDtoSchema),
    placements: z.array(contentPlacementSchema),
    folderId: folderIdSchema.nullable(),
  })

  const offlineChangeSchema = z.discriminatedUnion('kind', [
    presetCreateSchema,
    presetUpdateSchema,
    presetDeleteSchema,
    photoUploadSchema,
    photoDeleteSchema,
    logoUploadSchema,
    logoDeleteSchema,
    folderCreateSchema,
    folderUpdateSchema,
    folderDeleteSchema,
    photoMoveSchema,
    presetMoveSchema,
  ])

  const pendingOperationSchema = z.object({
    sequence: z.number().int().positive(),
    id: syncOperationIdSchema,
    userId: z.string().min(1),
    organizationId: z.string().min(1),
    change: offlineChangeSchema,
    state: z.enum(['pending', 'blocked', 'conflict', 'synced']),
    error: z.string().nullable(),
  })

  return { offlineChangeSchema, pendingOperationSchema }
}

const offlineSchemas: { built: ReturnType<typeof buildOfflineSchemas> | null } = { built: null }

function offlineSchemasOnce(): ReturnType<typeof buildOfflineSchemas> {
  offlineSchemas.built ??= buildOfflineSchemas()
  return offlineSchemas.built
}

function buildCachedRecordSchema() {
  return z.object({
    key: z.string(),
    userId: z.string(),
    organizationId: z.string(),
    value: z.unknown(),
  })
}

const cachedRecordSchemaCache: { built: ReturnType<typeof buildCachedRecordSchema> | null } = {
  built: null,
}

function cachedRecordSchemaOnce(): ReturnType<typeof buildCachedRecordSchema> {
  cachedRecordSchemaCache.built ??= buildCachedRecordSchema()
  return cachedRecordSchemaCache.built
}

export const offlineChangeSchema = z.lazy(() => offlineSchemasOnce().offlineChangeSchema)
export const pendingOperationSchema = z.lazy(() => offlineSchemasOnce().pendingOperationSchema)
/** Kept separate from `offlineChangeSchema` so routine cache reads never build the 12-branch outbox union. */
export const cachedRecordSchema = z.lazy(() => cachedRecordSchemaOnce())

export type OfflineChange = z.infer<typeof offlineChangeSchema>
export type PendingOperation = z.infer<typeof pendingOperationSchema>
export type NewOperation = Omit<PendingOperation, 'sequence'>
export type CachedRecord = z.infer<typeof cachedRecordSchema>
