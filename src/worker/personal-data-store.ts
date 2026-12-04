import type { AccountExport } from '../shared/account-export'

/** Reads everything kept about one account for its own export; null when the account is gone. */
export interface PersonalDataStore {
  exportFor(userId: string, now: Date): Promise<AccountExport | null>
}
