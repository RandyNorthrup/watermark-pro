/** Download the active workspace's editing data before promising offline readiness. */
import {
  assetListResponseSchema,
  photoListResponseSchema,
  storageUsageSchema,
} from '../../shared/api'
import { watermarkListResponseSchema } from '../../shared/api-watermark'
import { folderListSchema } from '../../shared/folders'
import { cachedWorkspaceJson } from './offline-cache'
import { offlineUserId } from './offline-context'
import { offlineOperations, offlineRecordKey, readOfflineRecords } from './offline-database'
import { loadWorkspaceMedia } from './offline-media'
import { workspaceCacheReconciliation } from './offline-reconciliation'
import { UserFacingError } from './user-facing-error'
import { yieldToMain } from './yield-to-main'

/** Gallery media is retained when opened or saved; preset logos are prepared eagerly. */
export async function prepareWorkspaceOffline(organizationId: string): Promise<void> {
  const root = `/api/orgs/${organizationId}`
  const paths = [
    `${root}/watermarks`,
    `${root}/assets`,
    `${root}/photos`,
    `${root}/photos/usage`,
    `${root}/folders?kind=photo`,
    `${root}/folders?kind=preset`,
  ]
  // Yield before opening IndexedDB and building reconcilers so mounting the
  // background sync panel never shares one task with initial route hydration.
  await yieldToMain()
  const userId = offlineUserId()
  const operations = await offlineOperations(userId)
  await yieldToMain()
  const reconcilePhotos = await workspaceCacheReconciliation(
    organizationId,
    'photo',
    undefined,
    operations,
  )
  await yieldToMain()
  const reconcilePresets = await workspaceCacheReconciliation(
    organizationId,
    'preset',
    undefined,
    operations,
  )
  await yieldToMain()
  const reconcileLogos = await workspaceCacheReconciliation(
    organizationId,
    'logo',
    undefined,
    operations,
  )
  await yieldToMain()
  const reconcilePhotoFolders = await workspaceCacheReconciliation(
    organizationId,
    'folder',
    'photo',
    operations,
  )
  await yieldToMain()
  const reconcilePresetFolders = await workspaceCacheReconciliation(
    organizationId,
    'folder',
    'preset',
    operations,
  )
  const photoRead = { isFallback: false }
  const markPhotoFallback = () => {
    photoRead.isFallback = true
  }
  // Prepare collections in small yielding steps rather than a six-way burst so
  // background offline readiness never contends with initial route rendering.
  await yieldToMain()
  await cachedWorkspaceJson(
    organizationId,
    `${root}/watermarks`,
    watermarkListResponseSchema,
    async (value) =>
      await reconcilePresets(
        value.watermarks.map((preset) => preset.id),
        true,
      ),
  )
  await yieldToMain()
  const assets = await cachedWorkspaceJson(
    organizationId,
    `${root}/assets`,
    assetListResponseSchema,
    async (value) =>
      await reconcileLogos(
        value.assets.map((asset) => asset.id),
        true,
      ),
  )
  await yieldToMain()
  const firstPage = await cachedWorkspaceJson(
    organizationId,
    `${root}/photos`,
    photoListResponseSchema,
    undefined,
    markPhotoFallback,
  )
  await yieldToMain()
  await cachedWorkspaceJson(organizationId, `${root}/photos/usage`, storageUsageSchema)
  await yieldToMain()
  await cachedWorkspaceJson(
    organizationId,
    `${root}/folders?kind=photo`,
    folderListSchema,
    async (value) =>
      await reconcilePhotoFolders(
        value.folders.map((folder) => folder.id),
        true,
      ),
  )
  await yieldToMain()
  await cachedWorkspaceJson(
    organizationId,
    `${root}/folders?kind=preset`,
    folderListSchema,
    async (value) =>
      await reconcilePresetFolders(
        value.folders.map((folder) => folder.id),
        true,
      ),
  )
  const photoIds = firstPage.photos.map((photo) => photo.id)
  const cursors = new Set<string>()
  let cursor = firstPage.nextCursor
  while (cursor !== null) {
    if (cursors.has(cursor)) {
      throw new Error('Gallery preparation received a repeated page. Reconnect and retry.')
    }
    cursors.add(cursor)
    await yieldToMain()
    const path = `${root}/photos?cursor=${encodeURIComponent(cursor)}`
    const page = await cachedWorkspaceJson(
      organizationId,
      path,
      photoListResponseSchema,
      undefined,
      markPhotoFallback,
    )
    paths.push(path)
    photoIds.push(...page.photos.map((photo) => photo.id))
    cursor = page.nextCursor
  }
  if (!photoRead.isFallback) {
    await yieldToMain()
    await reconcilePhotos(photoIds, true)
  }
  for (const asset of assets.assets) {
    await yieldToMain()
    const path = `${root}/assets/${asset.id}/file`
    await loadWorkspaceMedia(organizationId, path)
    paths.push(path)
  }
  await yieldToMain()
  const activeUserId = offlineUserId()
  const keys = paths.map((path) => offlineRecordKey(activeUserId, organizationId, path))
  const records = await readOfflineRecords(keys)
  for (const key of keys) {
    if (!records.has(key)) {
      throw new UserFacingError('errors.client.preparationNotSaved')
    }
  }
}
