'use client'

import { AlertCircle, CheckCircle2, KeyRound, ShieldCheck } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { createClient } from '@/utils/supabase/client'

export type TotpFactor = {
  id: string
  friendly_name?: string | null
  status: string
}

export function MfaGateClient({
  mfaRequired,
  initialLevel,
  initialFactors,
}: {
  mfaRequired: boolean
  initialLevel: string | null
  initialFactors: TotpFactor[]
}) {
  const router = useRouter()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [currentLevel, setCurrentLevel] = useState<string | null>(initialLevel)
  const [factors, setFactors] = useState<TotpFactor[]>(initialFactors)
  const [enrollData, setEnrollData] = useState<{
    id: string
    qrCode: string
    secret: string
  } | null>(null)
  const [code, setCode] = useState('')

  const refreshMfaState = async () => {
    const supabase = createClient()
    const [{ data: aal }, { data: factorData, error: factorErr }] = await Promise.all([
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      supabase.auth.mfa.listFactors(),
    ])
    if (factorErr) {
      setError('Could not load MFA factors.')
    } else {
      setCurrentLevel(aal?.currentLevel ?? null)
      setFactors((factorData?.totp ?? []) as TotpFactor[])
    }
  }

  const startEnrollment = async () => {
    setError(null)
    setSuccess(null)
    setSubmitting(true)
    const supabase = createClient()
    const { data, error: enrollError } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: 'BloodLink Admin TOTP',
    })
    setSubmitting(false)

    if (enrollError || !data) {
      setError(enrollError?.message ?? 'Could not start TOTP enrollment.')
      return
    }

    setEnrollData({
      id: data.id,
      qrCode: data.totp.qr_code,
      secret: data.totp.secret,
    })
  }

  const verifyFactor = async (factorId: string) => {
    setError(null)
    setSuccess(null)
    setSubmitting(true)
    const supabase = createClient()
    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
      factorId,
      code: code.trim(),
    })
    setSubmitting(false)

    if (verifyError) {
      setError('Invalid 6-digit authentication code. Please try again.')
      return
    }

    setCode('')
    setEnrollData(null)
    setSuccess('MFA verified (AAL2 session active).')
    await refreshMfaState()
    router.refresh()
    router.push('/admin')
  }

  const verifiedFactor = factors.find((f) => f.status === 'verified')

  return (
    <div className="max-w-xl space-y-5">
      <Card padding="lg" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
            <SectionLabel>Session assurance</SectionLabel>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={currentLevel === 'aal2' ? 'available' : 'pending'}>
              Current: {currentLevel ?? 'aal1'}
            </Badge>
            <Badge variant={mfaRequired ? 'urgent' : 'neutral'}>
              {mfaRequired ? 'Enforcement: ON' : 'Enforcement: Opt-in'}
            </Badge>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-critical/30 bg-critical/5 px-3.5 py-2.5 text-sm text-critical"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="flex items-start gap-2 rounded-lg border border-[#00B4B7] bg-success/20 px-3.5 py-2.5 text-sm font-medium text-[#062E2F]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{success}</span>
          </div>
        )}

        {verifiedFactor ? (
          <div className="space-y-4">
            <p className="text-sm text-muted">
              A verified authenticator is attached to your admin account. Enter a 6-digit code to verify your session.
            </p>
            <Input
              label="6-digit authenticator code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="123456"
              inputMode="numeric"
              maxLength={6}
            />
            <Button
              loading={submitting}
              disabled={code.trim().length < 6}
              onClick={() => void verifyFactor(verifiedFactor.id)}
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              Verify code
            </Button>
          </div>
        ) : enrollData ? (
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Scan this QR code with your authenticator app, or enter the setup key manually, then enter the 6-digit code below.
            </p>
            <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-background p-4">
              {/* Supabase returns an SVG data URI for TOTP QR enrollment */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={enrollData.qrCode}
                alt="Scan QR code with authenticator app"
                width={180}
                height={180}
                className="rounded border border-border bg-white p-2"
              />
              <p className="font-mono text-xs break-all text-foreground">
                Secret: {enrollData.secret}
              </p>
            </div>
            <Input
              label="6-digit verification code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="123456"
              inputMode="numeric"
              maxLength={6}
            />
            <Button
              loading={submitting}
              disabled={code.trim().length < 6}
              onClick={() => void verifyFactor(enrollData.id)}
            >
              Confirm enrollment
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted">
              No TOTP authenticator is enrolled yet. Enroll one now to protect administrator access. Set <code className="font-mono text-xs">ADMIN_MFA_REQUIRED=true</code> in your environment once all admins are enrolled.
            </p>
            <Button loading={submitting} onClick={() => void startEnrollment()}>
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Enroll TOTP authenticator
            </Button>
          </div>
        )}
      </Card>
    </div>
  )
}
