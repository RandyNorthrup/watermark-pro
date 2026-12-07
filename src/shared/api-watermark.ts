/**
 * Wire schemas that carry a full `WatermarkSpec`. Kept out of `api.ts` so that
 * importing the lean, boot-path schemas (session, public config, audit) never
 * pulls in the ~26 kB watermark spec module (PLAN.md §5.5): only the library,
 * designer and editor — all lazily loaded routes — reach these.
 */
import { z } from 'zod'

import { presetNameSchema } from './api'
import { folderIdSchema, folderRevisionSchema } from './folders'
import { presetVersionSchema } from './sync'
import { watermarkSpecSchema } from './watermark'

export const saveWatermarkRequestSchema = z.lazy(() =>
  z.object({
    name: presetNameSchema,
    spec: watermarkSpecSchema,
    expectedUpdatedAt: presetVersionSchema.optional(),
    folderId: folderIdSchema.nullable().optional(),
    expectedFolderRevision: folderRevisionSchema.optional(),
    expectedFolderVersionId: folderIdSchema.nullable().optional(),
  }),
)

export type SaveWatermarkRequest = z.infer<typeof saveWatermarkRequestSchema>

export const watermarkLockRequestSchema = z.lazy(() =>
  z.object({
    isLocked: z.boolean(),
  }),
)

export const watermarkDtoSchema = z.lazy(() =>
  z.object({
    id: z.string(),
    organizationId: z.string(),
    name: z.string(),
    spec: watermarkSpecSchema,
    isLocked: z.boolean().default(false),
    createdBy: z.string().nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    folderId: folderIdSchema.nullable().default(null),
    folderRevision: folderRevisionSchema.default(0),
    folderVersionId: folderIdSchema.nullable().default(null),
  }),
)

/** Decoding older records supplies root placement; every admitted DTO has explicit fields. */
export type WatermarkDto = z.infer<typeof watermarkDtoSchema>

export const watermarkListResponseSchema = z.lazy(() =>
  z.object({ watermarks: z.array(watermarkDtoSchema) }),
)
