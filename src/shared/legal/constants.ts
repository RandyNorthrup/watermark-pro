/** Links used by the public legal pages, loaded with those pages only (not the application shell). */
import { APP_SOURCE_URL } from '../constants'

/** Public contact, provider notices and supervisory authorities named by the localized legal pages. */
export const LEGAL_LINKS = {
  support: 'mailto:support@lumafoil.com',
  security: `${APP_SOURCE_URL}/security/advisories/new`,
  turnstile: 'https://www.cloudflare.com/turnstile-privacy-policy/',
  /** The European Data Protection Board's list of national supervisory authorities. */
  supervisoryAuthorities: 'https://www.edpb.europa.eu/about-edpb/about-edpb/members_en',
  /** The UK supervisory authority's complaints page. */
  ukSupervisoryAuthority: 'https://ico.org.uk/make-a-complaint/',
} as const
