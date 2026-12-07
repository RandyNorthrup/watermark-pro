/** Durable workspace cache and outbox. A local save is acknowledged only after transaction commit. */
import { decodeOfflineRecord, encodeOfflineOperation, encodeOfflineRecord } from './offline-binary'
import { captureOfflineOwner, currentOfflineUser } from './offline-context'
import type { NewOperation, PendingOperation } from './offline-model'
import { type CachedRecord, cachedRecordSchema } from './offline-record'
import { UserFacingError } from './user-facing-error'

async function loadOperationDecoder(): Promise<(value: unknown) => PendingOperation> {
  const { decodeOfflineOperation } = await import('./offline-operation-codec')
  return decodeOfflineOperation
}

const DATABASE_NAME = 'watermark-pro-offline'
const DATABASE_VERSION = 1
const RECORDS = 'records'
const OUTBOX = 'outbox'
const ACTIVE_ACCOUNT_KEY = 'active-account'

/** The Share Target worker uses this account-scoped marker when a device has no network. */
export async function rememberOfflineAccount(userId: string): Promise<void> {
  await cacheOfflineRecord({ key: ACTIVE_ACCOUNT_KEY, userId, organizationId: '', value: null })
}

function openDatabaseWithState(): Promise<{ database: IDBDatabase; isFresh: boolean }> {
  return new Promise((resolve, reject) => {
    let isFresh = false
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)
    request.addEventListener('upgradeneeded', () => {
      isFresh = true
      request.result.createObjectStore(RECORDS, { keyPath: 'key' })
      request.result.createObjectStore(OUTBOX, { keyPath: 'sequence', autoIncrement: true })
    })
    request.addEventListener('success', () => {
      const database = request.result
      database.addEventListener('versionchange', () => database.close())
      resolve({ database, isFresh })
    })
    request.addEventListener('error', () =>
      reject(request.error ?? new Error('Offline storage could not open.')),
    )
    request.addEventListener('blocked', () =>
      reject(new Error('Close other Lumafoil tabs to update offline storage.')),
    )
  })
}

async function openDatabase(): Promise<IDBDatabase> {
  const { database } = await openDatabaseWithState()
  return database
}

function requestValue<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.addEventListener('success', () => resolve(request.result))
    request.addEventListener('error', () =>
      reject(request.error ?? new Error('Offline storage could not be read.')),
    )
  })
}

async function write(
  action: (transaction: IDBTransaction, isFresh: boolean) => void,
): Promise<void> {
  const { database, isFresh } = await openDatabaseWithState()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction([RECORDS, OUTBOX], 'readwrite')
      transaction.addEventListener('complete', () => resolve())
      transaction.addEventListener('abort', () =>
        reject(transaction.error ?? new Error('Offline save did not complete.')),
      )
      transaction.addEventListener('error', (event) => {
        const requestError = event.target instanceof IDBRequest ? event.target.error : null
        reject(
          requestError ??
            transaction.error ??
            new Error('Offline save failed. Check available device storage.'),
        )
      })
      try {
        action(transaction, isFresh)
      } catch (error) {
        transaction.abort()
        reject(error instanceof Error ? error : new Error(String(error)))
      }
    })
  } finally {
    database.close()
  }
}

/** Scope is part of the primary key, so equal URLs or ids cannot cross accounts. */
export function offlineRecordKey(userId: string, organizationId: string, name: string): string {
  return JSON.stringify([userId, organizationId, name])
}

/** Read a scoped cache entry; callers validate its value against the endpoint's wire schema. */
export async function readOfflineRecord(key: string): Promise<CachedRecord | null> {
  const database = await openDatabase()
  try {
    const value: unknown = await requestValue(
      database.transaction(RECORDS).objectStore(RECORDS).get(key),
    )
    return value === undefined ? null : decodeOfflineRecord(value)
  } finally {
    database.close()
  }
}

/** Verify a batch of scoped cache entries in one read-only transaction. */
export async function readOfflineRecords(
  keys: readonly string[],
): Promise<Map<string, CachedRecord>> {
  const database = await openDatabase()
  try {
    const store = database.transaction(RECORDS).objectStore(RECORDS)
    const values = await Promise.all(
      keys.map(async (key): Promise<[string, unknown]> => [
        key,
        await requestValue(store.get(key)),
      ]),
    )
    const records = new Map<string, CachedRecord>()
    for (const [key, value] of values) {
      if (value !== undefined) records.set(key, decodeOfflineRecord(value))
    }
    return records
  } finally {
    database.close()
  }
}

/** Commit a server-confirmed cache record. */
export async function cacheOfflineRecord(record: CachedRecord): Promise<void> {
  const owner = currentOfflineUser() === null ? undefined : captureOfflineOwner()
  const encoded = await encodeOfflineRecord(record)
  owner?.assertCurrent()
  await write((transaction) => {
    owner?.assertCurrent()
    transaction.objectStore(RECORDS).put(encoded)
  })
}

/** Delete one record only inside the currently admitted account and workspace scope. */
export async function removeOfflineRecord(
  userId: string,
  organizationId: string,
  name: string,
): Promise<void> {
  const owner = captureOfflineOwner()
  if (owner.userId !== userId) throw new UserFacingError('errors.accountChanged')
  const key = offlineRecordKey(userId, organizationId, name)
  owner.assertCurrent()
  await write((transaction) => {
    owner.assertCurrent()
    transaction.objectStore(RECORDS).delete(key)
  })
}

/** Atomically update scoped metadata; binary saves prepare their buffers through cacheOfflineRecord. */
export async function updateOfflineRecord(
  key: string,
  update: (previous: CachedRecord | null) => CachedRecord,
): Promise<void> {
  await write((transaction) => {
    const store = transaction.objectStore(RECORDS)
    const request = store.get(key)
    request.addEventListener('success', () => {
      try {
        const raw: unknown = request.result
        const previous = raw === undefined ? null : decodeOfflineRecord(raw)
        const next = cachedRecordSchema.parse(update(previous))
        if (next.key !== key) throw new Error('An offline update cannot change its record key')
        if (next.value instanceof Blob)
          throw new TypeError('Use cacheOfflineRecord to prepare binary data before a transaction.')
        store.put(next)
      } catch {
        // Async IDB event callbacks are outside write()'s synchronous catch.
        // Aborting prevents an invalid/update-failed record from committing.
        transaction.abort()
      }
    })
  })
}

/** The outbox row contains both the displayed local value and its future server operation. */
export async function commitOfflineChange(operation: NewOperation): Promise<void> {
  const owner = currentOfflineUser() === null ? undefined : captureOfflineOwner()
  const encoded = await encodeOfflineOperation(operation)
  owner?.assertCurrent()
  await write((transaction) => {
    owner?.assertCurrent()
    transaction.objectStore(OUTBOX).add(encoded)
  })
}

/** Operations are read in monotonically allocated transaction order, including across tabs. */
export async function offlineOperations(userId: string): Promise<PendingOperation[]> {
  const database = await openDatabase()
  try {
    const value: unknown = await requestValue(
      database.transaction(OUTBOX).objectStore(OUTBOX).getAll(),
    )
    if (!Array.isArray(value)) throw new TypeError('Invalid offline operation list')
    if (value.length === 0) return []
    const decodeOperation = await loadOperationDecoder()
    return value
      .map((item: unknown) => decodeOperation(item))
      .filter((item) => item.userId === userId)
  } finally {
    database.close()
  }
}

/** Server-confirmed entries remain local for offline reading but never replay. */
export async function pendingOperations(userId: string): Promise<PendingOperation[]> {
  const operations = await offlineOperations(userId)
  return operations.filter((operation) => operation.state !== 'synced')
}

/** A failed operation stays durable until it is retried or explicitly discarded. */
export async function updatePendingOperation(operation: PendingOperation): Promise<void> {
  const owner = currentOfflineUser() === null ? undefined : captureOfflineOwner()
  const encoded = await encodeOfflineOperation(operation)
  owner?.assertCurrent()
  await write((transaction) => {
    owner?.assertCurrent()
    transaction.objectStore(OUTBOX).put(encoded)
  })
}

/** Explicitly discard a resolved or unwanted local operation. */
export async function discardOfflineOperation(sequence: number): Promise<void> {
  await write((transaction) => {
    transaction.objectStore(OUTBOX).delete(sequence)
  })
}

/** Move acknowledged media to the cache and retire its journal row in one transaction. */
export async function retireOfflineOperations(
  sequences: number[],
  records: CachedRecord[],
  removedKeys: string[],
): Promise<void> {
  const owner = currentOfflineUser() === null ? undefined : captureOfflineOwner()
  const encodedRecords = await Promise.all(records.map((record) => encodeOfflineRecord(record)))
  owner?.assertCurrent()
  await write((transaction) => {
    owner?.assertCurrent()
    const cache = transaction.objectStore(RECORDS)
    for (const record of encodedRecords) {
      cache.put(record)
    }
    for (const key of removedKeys) {
      cache.delete(key)
    }
    for (const sequence of sequences) {
      transaction.objectStore(OUTBOX).delete(sequence)
    }
  })
}

/** Full test/device reset; normal sign-out uses the account-scoped deletion below. */
export async function clearOfflineDatabase(): Promise<void> {
  await write((transaction) => {
    transaction.objectStore(RECORDS).clear()
    transaction.objectStore(OUTBOX).clear()
  })
}

/** Remove only the exiting account; a new save from another tab must survive sign-out. */
export async function clearOfflineAccountData(
  userId: string,
): Promise<{ hasPendingWork: boolean }> {
  let hasPendingWork = false
  await write((transaction) => {
    const outbox = transaction.objectStore(OUTBOX).openCursor()
    outbox.addEventListener('success', () => {
      const cursor = outbox.result
      if (cursor === null) {
        eraseAccountRows(transaction, userId)
        return
      }
      const row: unknown = cursor.value
      if (
        typeof row === 'object' &&
        row !== null &&
        'userId' in row &&
        row.userId === userId &&
        (!('state' in row) || row.state !== 'synced')
      ) {
        hasPendingWork = true
        const records = transaction.objectStore(RECORDS)
        const marker = records.get(ACTIVE_ACCOUNT_KEY)
        marker.addEventListener('success', () => {
          const value: unknown = marker.result
          if (
            typeof value === 'object' &&
            value !== null &&
            'userId' in value &&
            value.userId === userId
          )
            records.delete(ACTIVE_ACCOUNT_KEY)
        })
        return
      }
      cursor.continue()
    })
  })
  return { hasPendingWork }
}

function eraseAccountRows(transaction: IDBTransaction, userId: string): void {
  for (const name of [RECORDS, OUTBOX]) {
    const request = transaction.objectStore(name).openCursor()
    request.addEventListener('success', () => {
      const cursor = request.result
      if (cursor === null) return
      const row: unknown = cursor.value
      if (typeof row === 'object' && row !== null && 'userId' in row && row.userId === userId)
        cursor.delete()
      cursor.continue()
    })
  }
}

function clearOtherAccountsInTransaction(
  transaction: IDBTransaction,
  userId: string,
  decodeOperation: (value: unknown) => PendingOperation,
): void {
  for (const storeName of [RECORDS, OUTBOX]) {
    const request = transaction.objectStore(storeName).openCursor()
    request.addEventListener('success', () => {
      const cursor = request.result
      if (cursor === null) {
        return
      }
      try {
        const row =
          storeName === OUTBOX ? decodeOperation(cursor.value) : decodeOfflineRecord(cursor.value)
        if (row.userId !== userId) {
          if ('state' in row && row.state !== 'synced') {
            transaction.abort()
            return
          }
          cursor.delete()
        }
        cursor.continue()
      } catch {
        transaction.abort()
      }
    })
  }
}

/** Preserve this account's durable saves; refuse to erase another account's unresolved work. */
export async function clearOtherOfflineAccounts(userId: string): Promise<void> {
  const { database, isFresh } = await openDatabaseWithState()
  database.close()
  if (isFresh) return
  const decodeOperation = await loadOperationDecoder()
  await write((transaction, stillFresh) => {
    if (!stillFresh) clearOtherAccountsInTransaction(transaction, userId, decodeOperation)
  })
}

/** Atomically clear other accounts' cached data and record the active offline account in one transaction. */
export async function activateOfflineAccountStorage(
  userId: string,
  shouldClearOthers: boolean,
): Promise<void> {
  const encoded = await encodeOfflineRecord({
    key: ACTIVE_ACCOUNT_KEY,
    userId,
    organizationId: '',
    value: null,
  })
  const state = { shouldCleanOthers: false }
  await write((transaction, isFresh) => {
    if (shouldClearOthers && !isFresh) {
      state.shouldCleanOthers = true
      return
    }
    transaction.objectStore(RECORDS).put(encoded)
  })
  if (!state.shouldCleanOthers) return
  const decodeOperation = await loadOperationDecoder()
  await write((transaction, isFresh) => {
    transaction.objectStore(RECORDS).put(encoded)
    if (!isFresh) clearOtherAccountsInTransaction(transaction, userId, decodeOperation)
  })
}
