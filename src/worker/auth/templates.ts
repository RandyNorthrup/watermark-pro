import { escapeToBuffer, type StringBuffer } from 'hono/utils/html'

import {
  APP_NAME,
  EMAIL_DISPLAY_NAME_MAX_LENGTH,
  HEALTH_ALERT_MIN_INTERVAL_HOURS,
} from '../../shared/constants'
import type { WorkspaceGrantRole } from '../../shared/workspace-access'
import type { EmailMessage } from '../email/sender'

/**
 * HTML-escapes with Hono's escaper; every interpolation below goes through it.
 * The buffer type admits promises for streaming; `escapeToBuffer` only ever
 * appends to the leading string, which is all we read back.
 */
function escapeHtml(value: string): string {
  const buffer: StringBuffer = ['']
  escapeToBuffer(value, buffer)
  const [escaped] = buffer
  return typeof escaped === 'string' ? escaped : ''
}

/**
 * Names chosen by people (display names, workspace names) as they may appear
 * in an email: control and line-break characters removed (no header or
 * line injection), bidirectional overrides removed (no spoofed text order),
 * whitespace collapsed, and long names cut with an ellipsis.
 */
/** Control characters and line or paragraph separators: replaced by a space. */
const LINE_BREAKING = /[\p{Cc}\u{2028}\u{2029}]/gu
/** Bidirectional marks, embeddings, overrides and isolates: removed. */
const BIDI_CONTROLS = /[\u{200E}\u{200F}\u{202A}-\u{202E}\u{2066}-\u{2069}]/gu

export function emailDisplayName(value: string): string {
  const cleaned = value
    .replaceAll(LINE_BREAKING, ' ')
    .replaceAll(BIDI_CONTROLS, '')
    .replaceAll(/\s+/g, ' ')
    .trim()
  return cleaned.length <= EMAIL_DISPLAY_NAME_MAX_LENGTH
    ? cleaned
    : `${cleaned.slice(0, EMAIL_DISPLAY_NAME_MAX_LENGTH - 1).trimEnd()}…`
}

function layout(title: string, body: string, actionUrl: string, actionLabel: string): string {
  const safeUrl = escapeHtml(actionUrl)
  return `<!doctype html><html lang="en"><body style="font-family:system-ui,sans-serif;line-height:1.5;color:#1f2937;padding:24px">
<h1 style="font-size:20px">${escapeHtml(title)}</h1>
<p>${escapeHtml(body)}</p>
<p><a href="${safeUrl}" style="display:inline-block;background:#a94965;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px">${escapeHtml(actionLabel)}</a></p>
<p style="color:#6b7280;font-size:13px">If the button does not work, copy this link:<br>${safeUrl}</p>
<p style="color:#6b7280;font-size:13px">${escapeHtml(APP_NAME)}</p>
</body></html>`
}

export function verificationEmail(to: string, url: string): EmailMessage {
  return {
    to,
    subject: `Verify your email for ${APP_NAME}`,
    text: `Confirm your email address to finish creating your ${APP_NAME} account:\n\n${url}\n\nIf you did not sign up, ignore this message.`,
    html: layout(
      'Verify your email',
      `Confirm your email address to finish creating your ${APP_NAME} account. If you did not sign up, ignore this message.`,
      url,
      'Verify email',
    ),
  }
}

export function resetPasswordEmail(to: string, url: string): EmailMessage {
  return {
    to,
    subject: `Reset your ${APP_NAME} password`,
    text: `Someone requested a password reset for your ${APP_NAME} account. Use this link within one hour:\n\n${url}\n\nIf this was not you, ignore this message; your password is unchanged.`,
    html: layout(
      'Reset your password',
      'Use the button below within one hour. If this was not you, ignore this message; your password is unchanged.',
      url,
      'Reset password',
    ),
  }
}

export function invitationEmail(
  to: string,
  organizationName: string,
  inviterName: string,
  url: string,
): EmailMessage {
  const organization = emailDisplayName(organizationName)
  const inviter = emailDisplayName(inviterName)
  return {
    to,
    subject: `${inviter} invited you to ${organization} on ${APP_NAME}`,
    text: `${inviter} invited you to join ${organization} on ${APP_NAME}. Accept the invitation here:\n\n${url}`,
    html: layout(
      `Join ${organization}`,
      `${inviter} invited you to join ${organization} on ${APP_NAME}.`,
      url,
      'Accept invitation',
    ),
  }
}

/** Account admission email: it explicitly promises no membership or content access. */
export function siteInvitationEmail(to: string, inviterName: string, url: string): EmailMessage {
  const inviter = emailDisplayName(inviterName)
  const body = `${inviter} invited you to ${APP_NAME}. Create your own private account and workspace. This invitation does not give either of you access to the other's photos or presets. The invitation expires in seven days.`
  return {
    to,
    subject: `${inviter} invited you to ${APP_NAME}`,
    text: `${body}\n\n${url}`,
    html: layout(`You're invited to ${APP_NAME}`, body, url, 'Create your account'),
  }
}

/** A workspace invitation describes the exact grant and keeps optional site admission separate. */
export function workspaceInvitationEmail(
  to: string,
  workspaceName: string,
  inviterName: string,
  url: string,
  role: WorkspaceGrantRole,
  signupUrl: string | null,
): EmailMessage {
  const workspace = emailDisplayName(workspaceName)
  const inviter = emailDisplayName(inviterName)
  const permission = role === 'editor' ? 'edit' : 'view'
  const body = `${inviter} invited you to ${permission} the ${workspace} workspace on ${APP_NAME}. This shares this workspace only; your other workspaces stay private. The invitation expires in seven days.`
  const admission =
    signupUrl === null
      ? ''
      : `\n\nNew to ${APP_NAME}? Create your invited account first, then return to this email to accept workspace access:\n${signupUrl}`
  const signupHtml =
    signupUrl === null
      ? ''
      : `<p>New to ${escapeHtml(APP_NAME)}? <a href="${escapeHtml(signupUrl)}">Create Your Account</a>, then return to this email to accept workspace access.</p>`
  return {
    to,
    subject: `${inviter} shared ${workspace} with you on ${APP_NAME}`,
    text: `${body}\n\n${url}${admission}`,
    html: layout(`Join ${workspace}`, body, url, 'Open Invitation').replace(
      '</body>',
      () => `${signupHtml}</body>`,
    ),
  }
}

/**
 * Operator alert: the scheduled health check failed `failures` times in a row.
 * Worded as facts the check can establish, with no promise about cause or fix.
 */
export function healthAlertEmail(
  to: string,
  failures: number,
  since: Date,
  consoleUrl: string,
): EmailMessage {
  const body = `The scheduled health check has failed ${String(failures)} times in a row, starting at about ${since.toISOString()}. The check reads the ${APP_NAME} database (D1) every five minutes; while it fails, signed-in pages, uploads and share links are likely to fail too. No further alert is sent until the check passes again, and at most one alert is sent per ${String(HEALTH_ALERT_MIN_INTERVAL_HOURS)} hours. Next steps are in docs/operations/incident-response.md.`
  return {
    to,
    subject: `${APP_NAME} health check failing`,
    text: `${body}\n\nHealth history: ${consoleUrl}`,
    html: layout(`${APP_NAME} health check failing`, body, consoleUrl, 'Open health history'),
  }
}

/** Sent once, after an alert, when the health check passes again. */
export function healthRecoveredEmail(
  to: string,
  failures: number,
  consoleUrl: string,
): EmailMessage {
  const body = `The scheduled health check passed again after ${String(failures)} consecutive failures. Confirm in the health history, then record the incident with docs/operations/postmortem-template.md.`
  return {
    to,
    subject: `${APP_NAME} health check passing again`,
    text: `${body}\n\nHealth history: ${consoleUrl}`,
    html: layout(`${APP_NAME} health check passing again`, body, consoleUrl, 'Open health history'),
  }
}
