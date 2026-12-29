import type { ReactNode } from 'react'

interface StatusIndicatorProps {
  /** Visual colour token name for the status. */
  tone: 'available' | 'occupied' | 'reserved' | 'restricted' | 'unverified' | 'success' | 'warning' | 'error'
  children: ReactNode
  /** Show a pulsing dot for live statuses. */
  pulse?: boolean
}

const toneVar: Record<StatusIndicatorProps['tone'], string> = {
  available: 'var(--ps-status-available)',
  occupied: 'var(--ps-status-occupied)',
  reserved: 'var(--ps-status-reserved)',
  restricted: 'var(--ps-status-restricted)',
  unverified: 'var(--ps-status-unverified)',
  success: 'var(--ps-status-success)',
  warning: 'var(--ps-status-warning)',
  error: 'var(--ps-status-error)',
}

export function StatusIndicator({ tone, children, pulse = false }: StatusIndicatorProps) {
  return (
    <span className="inline-flex items-center gap-2 text-sm font-medium text-[var(--ps-text-secondary)]">
      <span className="relative flex h-2.5 w-2.5">
        {pulse && (
          <span
            className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60"
            style={{ backgroundColor: toneVar[tone] }}
          />
        )}
        <span
          className="relative inline-flex h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: toneVar[tone] }}
        />
      </span>
      {children}
    </span>
  )
}
