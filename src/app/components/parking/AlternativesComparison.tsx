import { Clock, Footprints } from 'lucide-react'
import type { ParkingOption } from '../../../types/parkingView'
import { availabilityLevel, formatDistance, freeSpaces } from '../../../utils/availability'
import { AvailabilityBadge } from './AvailabilityBadge'

interface AlternativesComparisonProps {
  options: ParkingOption[]
  value: string | null
  onChange: (areaId: string) => void
  /** Walking distance of the area being replaced. */
  currentWalkMetres: number
}

function difference(metres: number) {
  if (Math.abs(metres) < 10) return 'Same walk'
  return `${formatDistance(Math.abs(metres))} ${metres > 0 ? 'further' : 'closer'}`
}

/** Side-by-side choice of other areas. Nothing is preselected. */
export function AlternativesComparison({ options, value, onChange, currentWalkMetres }: AlternativesComparisonProps) {
  return (
    <fieldset>
      <legend className="mb-3 font-bold">Verified areas with space</legend>
      <div className="space-y-2.5">
        {options.map((option) => (
          <label
            key={option.area.id}
            className="block cursor-pointer rounded-3xl border-2 border-white bg-white p-4 shadow-soft transition hover:border-sky-soft has-checked:border-royal has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-royal"
          >
            <span className="flex items-center gap-3">
              <input
                type="radio"
                name="alternative"
                value={option.area.id}
                checked={option.area.id === value}
                onChange={() => onChange(option.area.id)}
                className="size-5 shrink-0 accent-[var(--ps-royal)] outline-none!"
              />
              <span className="min-w-0 flex-1 leading-snug font-bold">{option.area.name}</span>
              <AvailabilityBadge level={availabilityLevel(option.area)} />
            </span>
            <span className="mt-2.5 grid grid-cols-3 gap-2 pl-8 text-sm text-ink">
              <span><strong className="block font-heading text-xl leading-tight font-extrabold text-navy">{freeSpaces(option.area)}</strong>of {option.area.totalBays} free</span>
              <span><strong className="flex items-center gap-1 leading-7 text-navy"><Footprints size={15} className="text-royal" aria-hidden="true" />{formatDistance(option.walkMetres)}</strong>{difference(option.walkMetres - currentWalkMetres)}</span>
              <span><strong className="flex items-center gap-1 leading-7 text-navy"><Clock size={15} className="text-royal" aria-hidden="true" />{option.walkMinutes} min</strong>on foot</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
