import type { ReactNode } from 'react'

type Tone = 'brand' | 'accent' | 'neutral' | 'success' | 'warning' | 'info'

interface BadgeProps {
  tone?: Tone
  children: ReactNode
}

const toneClasses: Record<Tone, string> = {
  brand: 'bg-[var(--ps-tint-royal)] text-royal-deep',
  accent: 'bg-[var(--ps-tint-rose)] text-rose-deep',
  neutral: 'bg-[var(--ps-surface-alt)] text-[var(--ps-text-secondary)]',
  success: 'bg-[var(--ps-tint-success)] text-[var(--ps-success-text)]',
  warning: 'bg-[var(--ps-tint-warning)] text-[var(--ps-warning-text)]',
  info: 'bg-[var(--ps-tint-royal)] text-royal-deep',
}

export function Badge({ tone = 'neutral', children }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${toneClasses[tone]}`}
    >
      {children}
    </span>
  )
}
