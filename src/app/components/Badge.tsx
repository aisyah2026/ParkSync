import type { ReactNode } from 'react'

type Tone = 'brand' | 'accent' | 'neutral' | 'success' | 'warning' | 'info'

interface BadgeProps {
  tone?: Tone
  children: ReactNode
}

const toneClasses: Record<Tone, string> = {
  brand: 'bg-[#08678814] text-[var(--ps-cerulean)]',
  accent: 'bg-[#ED4D6E14] text-[var(--ps-bold-pink)]',
  neutral: 'bg-[var(--ps-surface-alt)] text-[var(--ps-text-secondary)]',
  success: 'bg-[#10B98114] text-[#0b8a63]',
  warning: 'bg-[#F59E0B14] text-[#b45309]',
  info: 'bg-[#07A0C314] text-[#04637a]',
}

export function Badge({ tone = 'neutral', children }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${toneClasses[tone]}`}
    >
      {children}
    </span>
  )
}
