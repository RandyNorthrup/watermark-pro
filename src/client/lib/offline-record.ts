/** Lightweight IndexedDB cache-record schema kept out of `offline-model.ts` so routine reads never load the outbox/watermark/API Zod graph. */
import { z } from 'zod/mini'

export const cachedRecordSchema = z.object({
  key: z.string(),
  userId: z.string(),
  organizationId: z.string(),
  value: z.unknown(),
})

export type CachedRecord = z.infer<typeof cachedRecordSchema>
