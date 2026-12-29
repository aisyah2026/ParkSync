import type { CSSProperties, ReactNode } from 'react'

/** Marks a control that is stored for later and changes nothing yet. */
export const LaterTag = () => <span className="rounded-full bg-[var(--ps-tint-unverified)] px-2 py-0.5 text-[0.7rem] font-bold text-[var(--ps-unverified-text)]">From Phase 8</span>

interface SliderProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  text: string
  later?: boolean
  onChange: (value: number) => void
}

export function Slider({ label, value, min, max, step, text, later, onChange }: SliderProps) {
  return (
    <label className="block">
      <span className="flex items-center justify-between gap-2 text-sm"><span className="flex items-center gap-2 font-semibold">{label}{later && <LaterTag />}</span><span className="font-semibold text-ink tabular-nums">{text}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} aria-valuetext={text} onChange={(event) => onChange(Number(event.target.value))} className="ps-range" style={{ '--ps-fill': `${((value - min) / (max - min)) * 100}%` } as CSSProperties} />
    </label>
  )
}

export function Toggle({ label, note, checked, onChange }: { label: string; note?: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
      <span><span className="block text-sm leading-tight font-semibold">{label}</span>{note && <span className="block text-[0.78rem] leading-snug text-ink-muted">{note}</span>}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} className="ps-switch" />
    </label>
  )
}

export const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="border-b border-line py-3.5 first:pt-0 last:border-0 last:pb-0">
    <h3 className="mb-2 text-[0.82rem] font-bold text-ink">{title}</h3>
    {children}
  </section>
)
