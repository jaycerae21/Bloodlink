import { describe, expect, it } from 'vitest'
import { CONSENT_POLICY_VERSION } from '@/lib/constants'
import {
  hasCurrentConsent,
  isAdminMfaRequired,
  isAdminProfile,
  needsAdminMfaChallenge,
  resolvePostLoginDestination,
  resolveProfileRole,
} from '@/lib/roles'

describe('role helpers', () => {
  it('defaults null, undefined, or unrecognized roles to donor', () => {
    expect(resolveProfileRole(null)).toBe('donor')
    expect(resolveProfileRole(undefined)).toBe('donor')
    expect(resolveProfileRole({ role: 'superadmin' })).toBe('donor')
    expect(isAdminProfile({ role: 'donor' })).toBe(false)
  })

  it('recognizes admin role strictly from profile', () => {
    expect(resolveProfileRole({ role: 'admin' })).toBe('admin')
    expect(isAdminProfile({ role: 'admin' })).toBe(true)
  })
})

describe('consent helpers', () => {
  it('requires a record matching the current policy version', () => {
    expect(hasCurrentConsent([])).toBe(false)
    expect(hasCurrentConsent([{ policy_version: '2025-01' }])).toBe(false)
    expect(
      hasCurrentConsent([{ policy_version: CONSENT_POLICY_VERSION }]),
    ).toBe(true)
  })
})

describe('admin MFA helpers', () => {
  it('treats ADMIN_MFA_REQUIRED as opt-in and only true when explicitly "true"', () => {
    expect(isAdminMfaRequired(undefined)).toBe(false)
    expect(isAdminMfaRequired('false')).toBe(false)
    expect(isAdminMfaRequired('true')).toBe(true)
    expect(isAdminMfaRequired(' TRUE ')).toBe(true)
  })

  it('requires aal2 only when MFA enforcement is enabled', () => {
    expect(needsAdminMfaChallenge({ currentLevel: 'aal1' }, false)).toBe(false)
    expect(needsAdminMfaChallenge({ currentLevel: 'aal1' }, true)).toBe(true)
    expect(needsAdminMfaChallenge({ currentLevel: 'aal2' }, true)).toBe(false)
  })
})

describe('post-login routing order', () => {
  it('routes admins first, then step 1 consent, then step 2 card upload, otherwise dashboard', () => {
    expect(
      resolvePostLoginDestination({
        role: 'admin',
        needsMfaChallenge: false,
        hasConsent: false,
        hasActiveCard: false,
      }),
    ).toBe('/admin')

    expect(
      resolvePostLoginDestination({
        role: 'admin',
        needsMfaChallenge: true,
        hasConsent: true,
        hasActiveCard: true,
      }),
    ).toBe('/admin/mfa')

    expect(
      resolvePostLoginDestination({
        role: 'donor',
        hasConsent: false,
        hasActiveCard: false,
      }),
    ).toBe('/onboarding')

    expect(
      resolvePostLoginDestination({
        role: 'donor',
        hasConsent: true,
        hasActiveCard: false,
        isGraceActive: false,
      }),
    ).toBe('/onboarding?step=2')

    expect(
      resolvePostLoginDestination({
        role: 'donor',
        hasConsent: true,
        hasActiveCard: false,
        isGraceActive: true,
      }),
    ).toBe('/dashboard')

    expect(
      resolvePostLoginDestination({
        role: 'donor',
        hasConsent: true,
        hasActiveCard: true,
      }),
    ).toBe('/dashboard')
  })
})
