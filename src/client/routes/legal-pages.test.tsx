import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { APP_SOURCE_URL } from '../../shared/constants'
import { LEGAL_LINKS } from '../../shared/legal/constants'
import { installFakeAuth } from '../test-support/fake-auth-module'
import { renderApp } from '../test-support/render-app'

vi.mock('../lib/auth-client', () => import('../test-support/fake-auth-module'))

beforeEach(() => {
  installFakeAuth()
})

describe('factual privacy and terms', () => {
  it('explains private admission, offline copies and chosen providers with usable private contact links', async () => {
    renderApp('/privacy')
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Privacy')
    expect(
      screen.getByText(/New accounts require an invitation and a verified email/),
    ).toBeInTheDocument()
    expect(screen.getByText(/Account-scoped copies and queued edits/)).toBeInTheDocument()
    expect(
      screen.getByText(/does not share the inviter’s workspace or content/),
    ).toBeInTheDocument()
    expect(screen.getByText(/includes no analytics beacon/)).toBeInTheDocument()
    const supportLinks = screen.getAllByRole('link', { name: 'support@lumafoil.com' })
    // Controller contact, rights requests, complaints and problem reports.
    expect(supportLinks).toHaveLength(4)
    for (const link of supportLinks) expect(link).toHaveAttribute('href', LEGAL_LINKS.support)
    expect(screen.getByRole('link', { name: 'GitHub’s private reporting form' })).toHaveAttribute(
      'href',
      `${APP_SOURCE_URL}/security/advisories/new`,
    )
    expect(screen.getByRole('link', { name: 'privacy notice' })).toHaveAttribute(
      'href',
      LEGAL_LINKS.turnstile,
    )
    expect(screen.queryByText(/Nothing is kept on our servers unless/)).not.toBeInTheDocument()
  })
  it('states the controller, lawful bases, retention, rights, providers and complaints route', async () => {
    renderApp('/privacy')
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Privacy')
    expect(
      screen.getByText(
        'Your photos are watermarked on your device. Nothing is uploaded unless you choose to save or share it, and originals never are.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText(/never leaves your device/i)).not.toBeInTheDocument()
    expect(screen.getByText(/is the controller of the personal data/)).toBeInTheDocument()

    const tableRows = (name: string) =>
      within(screen.getByRole('table', { name }))
        .getAllByRole('rowheader')
        .map((header) => header.textContent)
    expect(
      screen.getByRole('table', { name: 'Why Lumafoil uses personal data' }),
    ).toHaveTextContent('Legitimate interests: keeping accounts and the service safe.')
    expect(tableRows('How long data is kept')).toContain('Error reports')
    expect(screen.getByRole('table', { name: 'How long data is kept' })).toHaveTextContent(
      'No automatic deletion. Kept after account deletion.',
    )
    expect(tableRows('Your rights and how to use them')).toEqual([
      'See and export your data',
      'Delete your data',
      'Correct your data',
      'Limit what is kept',
      'Restrict or object to a use',
    ])
    expect(tableRows('Service providers')).toEqual([
      'Cloudflare, Inc. (United States)',
      'Microsoft Corporation (United States)',
    ])
    expect(tableRows('Cookies')).toContain('lumafoil.session_token')
    expect(tableRows('Storage on your device')).toContain('watermark-pro-offline (IndexedDB)')
    expect(screen.getByText(/does not sell your personal data/)).toBeInTheDocument()

    const authorities = screen.getByRole('link', {
      name: 'European Data Protection Board lists every national authority',
    })
    expect(authorities).toHaveAttribute('href', LEGAL_LINKS.supervisoryAuthorities)
    expect(screen.getByRole('link', { name: 'Information Commissioner’s Office' })).toHaveAttribute(
      'href',
      LEGAL_LINKS.ukSupervisoryAuthority,
    )
    // Every section heading is an h2 under the single h1, so the outline stays flat and valid.
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.queryAllByRole('heading', { level: 3 })).toHaveLength(0)
  })
  it('preserves ownership/warranty clauses while describing cloud sharing and bundled licenses honestly', async () => {
    renderApp('/terms')
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Terms of service')
    expect(screen.getByText(/You keep every right you already hold/)).toBeInTheDocument()
    expect(screen.getByText(/without warranty of any kind/)).toBeInTheDocument()
    expect(
      screen.getByText(/selected cloud transfers and sharing send content/),
    ).toBeInTheDocument()
    expect(screen.getByText(/Disconnected devices can retain local copies/)).toBeInTheDocument()
    expect(screen.getByText(/grants no site administration rights/)).toBeInTheDocument()
    expect(
      screen.getByText(/explicitly grant View or Edit access to that workspace/),
    ).toBeInTheDocument()
    expect(screen.getByText(/This shares no other workspace/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'support@lumafoil.com' })).toHaveAttribute(
      'href',
      LEGAL_LINKS.support,
    )
    expect(screen.queryByText(/never.*shared with third parties/)).not.toBeInTheDocument()
  })
})
