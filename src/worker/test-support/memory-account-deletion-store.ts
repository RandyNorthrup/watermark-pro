import type { AccountDeletionStore } from '../account-deletion-store'
import type { AccountStore } from '../account-store'
import type { AuditEntry } from '../audit'
import type { PhotoStore, ShareStore, WatermarkStore, AssetStore } from '../stores'
import type { UploadStore } from '../upload-store'

interface DeletionTables {
  user: { id?: string; banned?: boolean | null; banReason?: string | null }[]
  organization: { id: string }[]
  member: { organizationId: string; userId: string; role: string }[]
}

interface Dependencies {
  accounts: Pick<AccountStore, 'isPrivateWorkspace'>
  uploads: Pick<UploadStore, 'hasContent' | 'deletePhotos' | 'deleteLogo'>
  photos: PhotoStore
  assets: AssetStore
  watermarks: WatermarkStore
  shares: ShareStore
}

const PAGE = 100

/**
 * The memory model applies the plan step by step; the D1 store's single
 * batch, its re-checks and its atomicity are proven by the workers tests.
 */
export function createMemoryAccountDeletionStore(
  tables: DeletionTables,
  { accounts, uploads, photos, assets, watermarks, shares }: Dependencies,
): AccountDeletionStore {
  const membersOf = (organizationId: string) =>
    tables.member.filter((entry) => entry.organizationId === organizationId)
  async function personalOf(userId: string) {
    const id = `personal-${userId}`
    return (await accounts.isPrivateWorkspace(id)) &&
      tables.organization.some((row) => row.id === id)
      ? id
      : null
  }
  async function stagePersonal(organizationId: string, userId: string) {
    const entry: AuditEntry = {
      organizationId,
      actorUserId: userId,
      action: 'account.deletion_staged',
      targetType: 'user',
      targetId: userId,
    }
    const links = await shares.listForOrganization(organizationId)
    for (const share of links) await shares.revoke(organizationId, share.id)
    const presets = await watermarks.listForOrganization(organizationId)
    for (const preset of presets) await watermarks.delete(organizationId, preset.id)
    for (;;) {
      const page = await photos.list(organizationId, { limit: PAGE })
      if (page.photos.length === 0) break
      await uploads.deletePhotos(
        organizationId,
        page.photos.map((photo) => photo.id),
        entry,
      )
    }
    const logos = await assets.listForOrganization(organizationId, 'logo')
    for (const logo of logos) await uploads.deleteLogo(organizationId, logo.id, entry)
  }
  function removeWorkspace(organizationId: string) {
    tables.organization.splice(
      tables.organization.findIndex((row) => row.id === organizationId),
      1,
    )
    for (const entry of membersOf(organizationId))
      tables.member.splice(tables.member.indexOf(entry), 1)
  }
  return {
    async scope(userId) {
      const personal = await personalOf(userId)
      const owned = tables.member.filter(
        (entry) =>
          entry.userId === userId && entry.role === 'owner' && entry.organizationId !== personal,
      )
      return {
        personalWorkspaceId: personal,
        personalWorkspaceGuests:
          personal === null
            ? 0
            : membersOf(personal).filter((entry) => entry.userId !== userId).length,
        soleOwnedWorkspaces: owned
          .filter((entry) =>
            membersOf(entry.organizationId).every(
              (other) => other.userId === userId || other.role !== 'owner',
            ),
          )
          .map((entry) => ({
            organizationId: entry.organizationId,
            members: membersOf(entry.organizationId).length,
          })),
      }
    },
    async stage(plan) {
      const person = tables.user.find((row) => row.id === plan.userId)
      if (person?.banned !== true || (person.banReason ?? null) !== plan.banReason) return false
      for (const organizationId of plan.removableWorkspaceIds)
        if (membersOf(organizationId).length !== 1 || (await uploads.hasContent(organizationId)))
          return false
      if (plan.personalWorkspaceId !== null) {
        await stagePersonal(plan.personalWorkspaceId, plan.userId)
        // Queued cleanup records drain by id; the memory model has no finalizer to wait for.
        removeWorkspace(plan.personalWorkspaceId)
      }
      for (const organizationId of plan.removableWorkspaceIds) removeWorkspace(organizationId)
      return true
    },
  }
}
