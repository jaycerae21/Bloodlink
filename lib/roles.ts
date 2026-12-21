import { CONSENT_POLICY_VERSION } from '@/lib/constants'

export type UserRole = 'donor' | 'non_donor' | 'admin'
export type PublicSignupRole = 'donor' | 'non_donor'

export const UNDETERMINED_ROLE_ERROR =
  'Your account role could not be determined. Contact the system owner.'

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

/**
 * Strict role resolver: returns null when profile is missing or role is not explicitly 'admin', 'donor', or 'non_donor'.
 */
export function resolveStrictProfileRole(profile: ProfileRoleShape): UserRole | null {
  if (!profile) return null
  if (profile.role === 'admin') return 'admin'
  if (profile.role === 'donor') return 'donor'
  if (profile.role === 'non_donor') return 'non_donor'
  return null
}

export function resolveProfileRole(profile: ProfileRoleShape): UserRole {
  if (profile?.role === 'admin') return 'admin'
  if (profile?.role === 'non_donor') return 'non_donor'
  return 'donor'
}

export function isAdminProfile(profile: ProfileRoleShape): boolean {
  return resolveProfileRole(profile) === 'admin'
}

export function isRequesterMemberRole(role: UserRole | null | undefined): role is PublicSignupRole {
  return role === 'donor' || role === 'non_donor'
}

export function getRoleHomeRoute(role: UserRole): '/admin' | '/dashboard' {
  return role === 'admin' ? '/admin' : '/dashboard'
}

export function getRoleLabel(role: UserRole): string {
  if (role === 'admin') return 'Admin'
  if (role === 'non_donor') return 'Non-donor'
  return 'Donor'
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

/**
 * Single shared helper resolving the post-login destination for any role:
 * - admin -> /admin (or /admin/mfa if MFA is required), exempt from onboarding/consent/ID gates
 * - donor / non_donor -> /onboarding (step 1 consent) -> /onboarding?step=2 (card/ID) -> /dashboard
 */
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
  return getRoleHomeRoute(role)
}
