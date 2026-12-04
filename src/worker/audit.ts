import { z } from 'zod'

import { HEX_RADIX, MAX_CURSOR_LENGTH } from '../shared/constants'

export interface AuditEntry {
  organizationId?: string
  actorUserId?: string
  /** Snapshot of the actor's display name at the time of the action. */
  actorName?: string
  action: string
  targetType: string
  targetId?: string
  ipHash?: string
  userAgent?: string
  metadata?: Record<string, unknown>
}

export interface AuditRecord extends AuditEntry {
  id: string
  createdAt: Date
}

/** Where a page ends: the last row's time and id, in (createdAt DESC, id DESC) order. */
export interface AuditPosition {
  createdAt: Date
  id: string
}

/** One page of a workspace's history; every bound is optional except the size. */
export interface AuditQuery {
  limit: number
  /** Rows strictly after this position in newest-first order. */
  after?: AuditPosition | undefined
  /** Action starts with this text (already lowercase and validated). */
  action?: string | undefined
  /** Inclusive lower bound. */
  from?: Date | undefined
  /** Exclusive upper bound. */
  before?: Date | undefined
}

export interface AuditRecordPage {
  records: AuditRecord[]
  /** Position of the last row when more rows follow; null on the last page. */
  next: AuditPosition | null
}

/**
 * Append-only audit trail. Failures propagate: an action whose audit row
 * cannot be written is reported as failed rather than silently unrecorded.
 * D1 refuses UPDATE and DELETE on the table (migration 0026).
 */
export interface AuditStore {
  append(entry: AuditEntry): Promise<void>
  /**
   * Newest first, ordered by (createdAt DESC, id DESC) so a cursor stays
   * stable while new rows are appended ahead of it.
   */
  listForOrganization(organizationId: string, query: AuditQuery): Promise<AuditRecordPage>
  /** Every organization plus platform-level entries; newest first, same cap. Platform admins only. */
  listAll(): Promise<AuditRecord[]>
}

/**
 * One-way hash of a client address so audit rows can be correlated without
 * storing the address itself.
 */
export async function hashIp(ip: string, secret: string): Promise<string> {
  const data = new TextEncoder().encode(`${secret}:${ip}`)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(HEX_RADIX).padStart(2, '0'))
    .join('')
}

const CURSOR_ALPHABET = /^[\w-]+$/
const positionSchema = z.object({
  t: z.number().int().nonnegative(),
  i: z.string().min(1).max(MAX_CURSOR_LENGTH),
})

/**
 * Opaque page cursor: base64url of the last row's position. Opaque so the
 * client never builds one, and the encoding can change without an API change.
 */
export function encodeAuditCursor(position: AuditPosition): string {
  const json = JSON.stringify({ t: position.createdAt.getTime(), i: position.id })
  const binary = String.fromCodePoint(...new TextEncoder().encode(json))
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

/** A cursor this server did not issue (or one that was edited) decodes to null. */
export function decodeAuditCursor(cursor: string): AuditPosition | null {
  if (!CURSOR_ALPHABET.test(cursor)) return null
  let json: unknown
  try {
    const binary = atob(cursor.replaceAll('-', '+').replaceAll('_', '/'))
    const bytes = Uint8Array.from(binary, (character) => character.codePointAt(0) ?? 0)
    json = JSON.parse(new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(bytes))
  } catch {
    return null
  }
  const parsed = positionSchema.safeParse(json)
  return parsed.success ? { createdAt: new Date(parsed.data.t), id: parsed.data.i } : null
}
