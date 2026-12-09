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
