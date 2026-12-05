import { Hono } from 'hono'
import type { Context } from 'hono'

import { accountIdSchema } from '../../shared/account-identity'
import {
  WORKSPACE_SIGN_IN_POLICY,
  workspaceSignInPolicyRequestSchema,
  workspaceSignInPolicySchema,
  type WorkspaceSignInPolicy,
} from '../../shared/workspace-sign-in-policy'
import type { AppContext } from '../app-context'
import { hasStrongSignIn } from '../auth/recent-authentication'
import { apiErrors } from '../errors'
import { requirePermission } from '../middleware/permission'
import { requireSession } from '../middleware/session'
import { readJsonBody } from '../request-body'

const managerRoles: readonly string[] = WORKSPACE_SIGN_IN_POLICY.managerRoles

function workspaceId(c: Context<AppContext>): string {
  const parsed = accountIdSchema.safeParse(c.req.param('orgId'))
  if (!parsed.success) throw apiErrors.validation('Invalid workspace ID')
  return parsed.data
}

/** The member's own view; null membership is the same 403 every workspace route gives. */
async function policyFor(c: Context<AppContext>, organizationId: string) {
  const state = await c
    .get('services')
    .workspacePolicies.read(organizationId, c.get('session').user.id)
  if (state === null) throw apiErrors.forbidden()
  return state
}

function policyDto(
  c: Context<AppContext>,
  state: Awaited<ReturnType<typeof policyFor>>,
): WorkspaceSignInPolicy {
  return workspaceSignInPolicySchema.parse({
    requiresStrongSignIn: state.requiresStrongSignIn,
    canManage: managerRoles.includes(state.role),
    meetsRequirement: hasStrongSignIn(c.get('session').session),
  })
}

/**
 * Workspace sign-in policy (PLAN.md §4 Q28). Enforcement is not here: it is in
 * `requireSession`, which every workspace route runs. Changing the policy needs
 * the owner or admin role, a recent sign-in (`recent-authentication.ts`) and,
 * to turn it on, that the session doing it was itself established with a
 * passkey or a second factor.
 */
export const workspaceSignInPolicyRoutes = new Hono<AppContext>()
  .get('/orgs/:orgId/sign-in-policy', requireSession, async (c) => {
    const organizationId = workspaceId(c)
    return c.json(policyDto(c, await policyFor(c, organizationId)))
  })
  .put(
    '/orgs/:orgId/sign-in-policy',
    requireSession,
    requirePermission({ organization: ['update'] }),
    async (c) => {
      const organizationId = workspaceId(c)
      const input = workspaceSignInPolicyRequestSchema.safeParse(
        await readJsonBody(c.req.raw, WORKSPACE_SIGN_IN_POLICY.requestBytes),
      )
      if (!input.success) throw apiErrors.validation(input.error.issues)
      const { requiresStrongSignIn } = input.data
      const current = await policyFor(c, organizationId)
      const { session, user } = c.get('session')
      if (requiresStrongSignIn && !hasStrongSignIn(session))
        throw apiErrors.strongSignInSetupRequired()
      if (current.requiresStrongSignIn === requiresStrongSignIn)
        return c.json(policyDto(c, current))
      // The write repeats the role and session checks atomically; a change
      // between the read above and the write (a role removed, the session
      // revoked) refuses.
      if (
        !(await c
          .get('services')
          .workspacePolicies.setStrongSignIn(
            organizationId,
            { userId: user.id, sessionId: session.id },
            requiresStrongSignIn,
          ))
      )
        throw apiErrors.conflict()
      return c.json(policyDto(c, await policyFor(c, organizationId)))
    },
  )
