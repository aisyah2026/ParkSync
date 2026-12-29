import { type ReactNode } from 'react'
import { Badge } from './Badge'
import { BrandLogo } from './BrandLogo'

interface ComingSoonProps {
  eyebrow: string
  title: string
  subtitle: string
  icon: ReactNode
  accent: 'cerulean' | 'pink' | 'bluegreen'
  milestones: { label: string; note: string }[]
  footnote: string
}

const accents = {
  cerulean: 'var(--ps-cerulean)',
  pink: 'var(--ps-bold-pink)',
  bluegreen: 'var(--ps-blue-green)',
} as const

/**
 * Shared premium placeholder layout for the three experience pages.
 * Keeps each page as a polished "coming soon" screen until its phase.
 */
export function ComingSoon({
  eyebrow,
  title,
  subtitle,
  icon,
  accent,
  milestones,
  footnote,
}: ComingSoonProps) {
  return (
    <section className="relative overflow-hidden">
      {/* Layered background */}
      <div
        className="pointer-events-none absolute inset-0 bg-[var(--ps-surface-alt)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -top-32 -right-24 h-[380px] w-[380px] rounded-full opacity-[0.08]"
        style={{ backgroundColor: accents[accent] }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-40 -left-24 h-[320px] w-[320px] rounded-full bg-[var(--ps-cerulean)] opacity-[0.05]"
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="ps-rise ps-rise-1">
          <BrandLogo size="sm" showSubtitle={false} />
        </div>

        <p className="ps-rise ps-rise-1 mt-8 text-xs font-bold tracking-[0.25em] uppercase" style={{ color: accents[accent] }}>
          {eyebrow}
        </p>
        <h1 className="ps-rise ps-rise-2 mt-3 max-w-2xl font-[family-name:var(--ps-font-heading)] text-4xl leading-tight font-extrabold tracking-tight text-[var(--ps-text-primary)] sm:text-5xl">
          {title}
        </h1>
        <p className="ps-rise ps-rise-3 mt-5 max-w-xl text-base leading-relaxed text-[var(--ps-text-secondary)] sm:text-lg">
          {subtitle}
        </p>

        <div className="ps-rise ps-rise-4 mt-10 grid gap-4 sm:grid-cols-3">
          {milestones.map((m) => (
            <div
              key={m.label}
              className="rounded-[var(--ps-radius-lg)] border border-[var(--ps-border)] bg-white p-5 shadow-[var(--ps-shadow-sm)] transition-shadow hover:shadow-[var(--ps-shadow-md)]"
            >
              <span
                className="mb-3 block h-1.5 w-10 rounded-full"
                style={{ backgroundColor: accents[accent] }}
                aria-hidden="true"
              />
              <p className="text-sm font-bold text-[var(--ps-text-primary)]">{m.label}</p>
              <p className="mt-1 text-xs text-[var(--ps-text-muted)]">{m.note}</p>
            </div>
          ))}
        </div>

        <div className="ps-rise ps-rise-5 mt-10 flex items-center gap-3">
          <span
            className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--ps-radius-md)]"
            style={{ backgroundColor: 'color-mix(in srgb, ' + accents[accent] + ' 12%, white)' }}
          >
            {icon}
          </span>
          <Badge tone="warning">In development</Badge>
        </div>
        <p className="ps-rise ps-rise-5 mt-6 max-w-xl text-xs leading-relaxed text-[var(--ps-text-muted)]">
          {footnote}
        </p>
      </div>
    </section>
  )
}
