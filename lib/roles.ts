import { CONSENT_POLICY_VERSION } from '@/lib/constants'

export type UserRole = 'donor' | 'admin'

export type ProfileRoleShape = {
  role?: string | null
} | null | undefined

export type ConsentRecordShape = {
  policy_version?: string | null
}

export type AuthenticatorAssuranceShape = {
  currentLevel?: string | null
  nextLevel?: string | null
} | null | undefined

export function resolveProfileRole(profile: ProfileRoleShape): UserRole {
  return profile?.role === 'admin' ? 'admin' : 'donor'
}

export function isAdminProfile(profile: ProfileRoleShape): boolean {
  return resolveProfileRole(profile) === 'admin'
}

export function hasCurrentConsent(
  records: ConsentRecordShape[] | null | undefined,
  requiredVersion: string = CONSENT_POLICY_VERSION,
): boolean {
  if (!records?.length) return false
  return records.some((record) => record.policy_version === requiredVersion)
}

export function isAdminMfaRequired(envValue: string | undefined = process.env.ADMIN_MFA_REQUIRED): boolean {
  return envValue?.trim().toLowerCase() === 'true'
}

export function needsAdminMfaChallenge(
  aal: AuthenticatorAssuranceShape,
  mfaRequired: boolean,
): boolean {
  if (!mfaRequired) return false
  return aal?.currentLevel !== 'aal2'
}

export function resolvePostLoginDestination({
  role,
  needsMfaChallenge = false,
  hasConsent,
  hasActiveCard,
  isGraceActive = false,
}: {
  role: UserRole
  needsMfaChallenge?: boolean
  hasConsent: boolean
  hasActiveCard: boolean
  isGraceActive?: boolean
}): '/admin/mfa' | '/admin' | '/onboarding' | '/onboarding?step=2' | '/dashboard' {
  if (role === 'admin') {
    return needsMfaChallenge ? '/admin/mfa' : '/admin'
  }
  if (!hasConsent) {
    return '/onboarding'
  }
  if (!hasActiveCard && !isGraceActive) {
    return '/onboarding?step=2'
  }
  return '/dashboard'
}
