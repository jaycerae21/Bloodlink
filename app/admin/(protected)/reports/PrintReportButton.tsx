'use client'

import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/Button'

export function PrintReportButton() {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      leftIcon={<Printer />}
      onClick={() => window.print()}
      aria-label="Print or save report as PDF"
      className="no-print"
    >
      <span className="max-sm:hidden">Print / PDF</span>
    </Button>
  )
}
