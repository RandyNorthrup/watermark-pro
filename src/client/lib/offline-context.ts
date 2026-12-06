import { UserFacingError } from './user-facing-error'
/** Current local workspace owner. This identity never substitutes for server authorization. */
const context: { userId: string | null; generation: number } = { userId: null, generation: 0 }

/** Called when the shell resolves a session, including its validated offline display snapshot. */
export function setOfflineUser(userId: string | null): void {
  if (userId === null || context.userId !== userId) {
    context.generation += 1
  }
  context.userId = userId
}

/** Fence identity discovery even before any account has been admitted to local data. */
export function captureOfflineGeneration(): { generation: number; assertCurrent: () => void } {
  const generation = context.generation
  return {
    generation,
    assertCurrent() {
      if (context.generation !== generation) {
        throw new UserFacingError('errors.accountChanged')
      }
    },
  }
}

/** Capture before asynchronous work; a cookie/account transition invalidates every older result. */
export function captureOfflineOwner(): {
  userId: string
  generation: number
  assertCurrent: () => void
} {
  return { userId: offlineUserId(), ...captureOfflineGeneration() }
}

/** Account-boundary code may inspect an unset identity without admitting workspace operations. */
export function currentOfflineUser(): string | null {
  return context.userId
}

/** No operation may be stored or replayed without an explicit local owner. */
export function offlineUserId(): string {
  if (context.userId === null) {
    throw new UserFacingError('errors.client.signInToSaveOffline')
  }
  return context.userId
}

/** Browser storage is optional for online use, but required for durable offline saves. */
export function hasOfflineDatabase(): boolean {
  return typeof indexedDB !== 'undefined'
}
