'use client'

import { Activity, AlertTriangle, CheckCircle2, Smartphone } from 'lucide-react'
import { useState, useTransition } from 'react'
import { runSmsHealthCheck } from '@/app/auth/actions'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Loader } from '@/components/ui/Loader'
import { SectionLabel } from '@/components/ui/SectionLabel'
import type { SmsHealthCheckResult, SmsProviderId } from '@/lib/sms/types'

export default function SmsHealthCheckCard({
  providerId,
  providerLabel,
  modeLabel,
  envConfigured,
  envMessage,
  supportsDeviceStatus,
  supportsDeliveryWebhook,
  webhookConfigured = false,
}: {
  providerId: SmsProviderId
  providerLabel: string
  modeLabel: string
  envConfigured: boolean
  envMessage?: string
  supportsDeviceStatus: boolean
  supportsDeliveryWebhook: boolean
  webhookConfigured?: boolean
}) {
  const [health, setHealth] = useState<SmsHealthCheckResult | null>(null)
  const [isPending, startTransition] = useTransition()

  const handleCheck = () => {
    startTransition(async () => {
      const result = await runSmsHealthCheck()
      setHealth(result)
    })
  }

  return (
    <Card padding="lg" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <SectionLabel tone="secondary">Provider health &amp; connection</SectionLabel>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-foreground">{providerLabel}</p>
            <Badge variant="neutral">{modeLabel}</Badge>
            <Badge variant={envConfigured ? 'available' : 'rejected'}>
              {envConfigured ? 'Env configured' : 'Missing config'}
            </Badge>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleCheck}
          disabled={isPending}
          leftIcon={
            isPending ? (
              <Loader size="xs" />
            ) : (
              <Activity aria-hidden="true" />
            )
          }
        >
          {isPending ? 'Checking...' : 'Check connection'}
        </Button>
      </div>

      {!envConfigured && envMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-critical/30 bg-critical/5 px-3 py-2.5 text-xs text-foreground"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-critical" aria-hidden="true" />
          <span>{envMessage} No real SMS will be dispatched until configured.</span>
        </div>
      )}

      {health && (
        <div
          role="status"
          aria-live="polite"
          className={`space-y-2 rounded-lg border p-3 text-xs ${
            health.deviceOffline
              ? 'border-pending-border bg-pending-bg/60 text-foreground'
              : health.ok
                ? 'border-success-border bg-success/15 text-foreground'
                : 'border-critical/30 bg-critical/5 text-foreground'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              {health.deviceOffline ? (
                <Smartphone className="h-4 w-4 text-pending-ink" aria-hidden="true" />
              ) : health.ok ? (
                <CheckCircle2 className="h-4 w-4 text-success-ink" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-critical" aria-hidden="true" />
              )}
              <span>{health.statusLabel}</span>
            </span>
            {health.details?.balanceLabel && (
              <Badge variant="neutral">{health.details.balanceLabel}</Badge>
            )}
          </div>

          <p className="leading-relaxed text-muted">{health.summary}</p>

          {health.details?.deviceLabel && (
            <p className="font-mono text-[11px] text-muted">
              Device: {health.details.deviceLabel}
            </p>
          )}
          {health.details?.warning && (
            <p className="font-medium text-foreground">{health.details.warning}</p>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-border pt-3 text-[11px] text-muted">
        <span>Active driver: <strong className="font-mono text-foreground">{providerId}</strong></span>
        <span>
          Delivery receipts:{' '}
          <strong className="text-foreground">
            {supportsDeliveryWebhook
              ? providerId === 'unisms' && !webhookConfigured
                ? 'Sent (unconfirmed) · webhook optional'
                : 'Webhook supported'
              : 'Sent (unconfirmed)'}
          </strong>
        </span>
        {supportsDeviceStatus && (
          <span>
            Gateway monitor: <strong className="text-foreground">Android heartbeat check</strong>
          </span>
        )}
      </div>
    </Card>
  )
}
