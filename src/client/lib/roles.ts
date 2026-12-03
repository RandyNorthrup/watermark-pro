import { isOrganizationRole, type PermissionRequest, roles } from '../../shared/permissions'

/**
 * Client-side mirror of the server rule set. Used only to hide controls a
 * role cannot use; the Worker authorises every request independently.
 */
export function canRole(role: string | null | undefined, request: PermissionRequest): boolean {
  return (
    role !== undefined &&
    role !== null &&
    isOrganizationRole(role) &&
    roles[role].authorize(request).success
  )
}
