import { z } from 'zod/mini'

import type { NewOperation, PendingOperation } from './offline-model'
import { type CachedRecord, cachedRecordSchema } from './offline-record'

const BINARY_FORMAT = 'lumafoil-binary-v1'
const storedBinarySchema = z.strictObject({
  format: z.literal(BINARY_FORMAT),
  type: z.string(),
  bytes: z.unknown(),
})

/** ArrayBuffer avoids WebKit's file-backed Blob storage failures without base64 expansion. */
async function encodeBlob(blob: Blob) {
  return { format: BINARY_FORMAT, type: blob.type, bytes: await blob.arrayBuffer() }
}

/** Restores a stored binary envelope to a Blob, leaving plain values and legacy Blobs intact. */
export function decodeBlob(value: unknown): unknown {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('format' in value) ||
    value.format !== BINARY_FORMAT
  )
    return value
  const stored = storedBinarySchema.parse(value)
  if (!(stored.bytes instanceof ArrayBuffer)) {
    throw new TypeError('Stored binary envelope is missing ArrayBuffer bytes.')
  }
  return new Blob([stored.bytes], { type: stored.type })
}

/** Existing Blob records remain readable; newly written media uses the versioned binary envelope. */
export async function encodeOfflineRecord(record: CachedRecord) {
  return {
    ...record,
    value: record.value instanceof Blob ? await encodeBlob(record.value) : record.value,
  }
}

export function decodeOfflineRecord(value: unknown): CachedRecord {
  const record = cachedRecordSchema.parse(value)
  return { ...record, value: decodeBlob(record.value) }
}

/** Binary reads finish before opening a write transaction, which must never await Blob I/O. */
export async function encodeOfflineOperation(operation: NewOperation | PendingOperation) {
  const change = operation.change
  if (change.kind === 'photo-upload') {
    const [blob, thumbnail] = await Promise.all([
      encodeBlob(change.blob),
      encodeBlob(change.thumbnail),
    ])
    return { ...operation, change: { ...change, blob, thumbnail } }
  }
  return change.kind === 'logo-upload'
    ? { ...operation, change: { ...change, blob: await encodeBlob(change.blob) } }
    : operation
}
