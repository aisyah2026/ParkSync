import { CarFront, Cloud, Radio, RadioTower, Smartphone, SquareParking, type LucideIcon } from 'lucide-react'
import { flowStages } from '../data/scenarios'
import type { FlowStage } from '../types'

const icons: LucideIcon[] = [CarFront, Radio, RadioTower, Cloud, SquareParking, Smartphone]

/** The proposed information flow, with a pulse that travels to the active step. */
export function FlowStrip({ stage }: { stage: FlowStage }) {
  return (
    <ol aria-label="Information flow" className="flex items-start">
      {flowStages.map((item, i) => {
        const Icon = icons[i]!
        const done = i <= stage
        const active = i === stage
        return (
          <li key={item.label} aria-current={active ? 'step' : undefined} className="relative flex min-w-0 flex-1 flex-col items-center text-center">
            {i > 0 && (
              <span className="absolute top-[1.3rem] right-1/2 left-[-50%] h-[3px] overflow-hidden rounded-full bg-sky-soft" aria-hidden="true">
                <span className="block h-full origin-left bg-[linear-gradient(90deg,var(--ps-royal),var(--ps-route))] transition-transform duration-1000 ease-out" style={{ transform: `scaleX(${done ? 1 : 0})` }} />
              </span>
            )}
            <span className={`relative grid size-11 place-items-center rounded-full border-[3px] border-white transition-colors duration-500 ${active ? 'bg-[image:var(--ps-gradient-action)] text-white' : done ? 'bg-[image:var(--ps-gradient-royal)] text-white' : 'bg-powder text-ink'}`}>
              {active && <span className="ps-pulse-ring absolute -inset-3 rounded-full bg-rose/50" aria-hidden="true" />}
              <Icon size={20} strokeWidth={2.4} className="relative" aria-hidden="true" />
            </span>
            <span className={`mt-1.5 px-1 text-[0.8rem] leading-tight font-bold ${active ? 'text-rose-deep' : 'text-navy'}`}>{item.label}</span>
          </li>
        )
      })}
    </ol>
  )
}
