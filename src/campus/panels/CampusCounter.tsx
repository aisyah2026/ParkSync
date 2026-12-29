import type { ParkingArea } from '../../types/parkingView'
import { availabilityLevel, type AvailabilityLevel } from '../../utils/availability'
import { campusTotals } from '../campusTotals'
import { availabilityStyle } from '../../app/components/parking/availabilityStyle'

const levels: AvailabilityLevel[] = ['available', 'filling', 'busy', 'full', 'unverified']

export function CampusCounter({ areas }: { areas: ParkingArea[] }) {
  const { free, total, unverified } = campusTotals(areas)
  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <p className="leading-none">
          <span className="font-heading text-[2.9rem] leading-none font-extrabold tracking-tight tabular-nums ps-ink-gradient">{free}</span>
          <span className="ml-2 text-base text-ink">of {total} spaces free</span>
        </p>
      </div>
      <div className="mt-3 flex h-3 gap-[3px] overflow-hidden rounded-full" aria-hidden="true">
        {levels.map((level) => {
          const count = areas.filter((area) => availabilityLevel(area) === level).length
          return count > 0 && <span key={level} className={`h-full rounded-[3px] ${level === 'unverified' ? 'ps-hatch' : ''}`} style={{ flex: count, backgroundColor: availabilityStyle[level].color }} />
        })}
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-3.5 gap-y-1 text-[0.82rem] text-ink">
        {levels.map((level) => {
          const count = areas.filter((area) => availabilityLevel(area) === level).length
          const { Icon, color, label } = availabilityStyle[level]
          return count > 0 && (
            <li key={level} className="flex items-center gap-1.5">
              <Icon size={14} strokeWidth={2.8} style={{ color }} aria-hidden="true" />
              <span><strong className="text-navy">{count}</strong> {label.toLowerCase()}</span>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-[0.82rem] leading-relaxed text-ink-muted">
        Simulated, across {areas.length} invented areas.{unverified > 0 && ` ${unverified} without a verified reading ${unverified === 1 ? 'is' : 'are'} not counted.`}
      </p>
    </div>
  )
}
