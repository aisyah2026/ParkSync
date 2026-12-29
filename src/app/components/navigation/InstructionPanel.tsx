import { ArrowUp, CornerUpLeft, CornerUpRight, Flag, type LucideIcon } from 'lucide-react'
import type { Manoeuvre } from '../../../types/campusMap'
import { formatDistance } from '../../../utils/availability'

const icons: Record<Manoeuvre, LucideIcon> = { straight: ArrowUp, left: CornerUpLeft, right: CornerUpRight, arrive: Flag }

interface InstructionPanelProps {
  manoeuvre: Manoeuvre
  metres: number
  text: string
  detail: string
  mode: 'driving' | 'walking'
}

/** The next move, sized to read at a glance. */
export function InstructionPanel({ manoeuvre, metres, text, detail, mode }: InstructionPanelProps) {
  const Icon = icons[manoeuvre]
  return (
    <div
      role="status"
      className={`flex items-center gap-4 rounded-card border-2 border-white/40 p-3.5 pr-6 text-white shadow-lift md:gap-5 md:p-4 md:pr-8 ${mode === 'driving' ? 'bg-[linear-gradient(140deg,#2f69cf_0%,#1f4d9f_100%)]' : 'bg-[linear-gradient(140deg,#d63561_0%,#b0234b_100%)]'}`}
    >
      <span className="grid size-16 shrink-0 place-items-center rounded-[1.25rem] bg-white/18 md:size-20" aria-hidden="true">
        <Icon className="size-10 md:size-13" strokeWidth={2.8} />
      </span>
      <span className="min-w-0">
        <span className="block font-heading text-[2.1rem] leading-none font-extrabold tracking-tight md:text-5xl">{formatDistance(metres)}</span>
        <span className="mt-1.5 block text-lg leading-tight font-bold text-balance md:text-2xl">{text}</span>
        <span className="mt-1 block text-sm leading-snug text-white md:text-base">{detail}</span>
      </span>
    </div>
  )
}
