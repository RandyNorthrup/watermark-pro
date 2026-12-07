/** Outbox operation decoder kept in a lazy module so online loads with an empty outbox never pull full Zod or watermark/API schemas. */
import { decodeBlob } from './offline-binary'
import { type PendingOperation, pendingOperationSchema } from './offline-model'

/** Restores encoded binary envelopes before validating an outbox row against the offline operation schema. */
export function decodeOfflineOperation(value: unknown): PendingOperation {
  if (
    typeof value === 'object' &&
    value !== null &&
    'change' in value &&
    typeof value.change === 'object' &&
    value.change !== null &&
    'kind' in value.change &&
    'blob' in value.change
  ) {
    const change = value.change
    if (change.kind === 'photo-upload' && 'thumbnail' in change)
      return pendingOperationSchema.parse({
        ...value,
        change: {
          ...change,
          blob: decodeBlob(change.blob),
          thumbnail: decodeBlob(change.thumbnail),
        },
      })
    if (change.kind === 'logo-upload')
      return pendingOperationSchema.parse({
        ...value,
        change: { ...change, blob: decodeBlob(change.blob) },
      })
  }
  return pendingOperationSchema.parse(value)
}
