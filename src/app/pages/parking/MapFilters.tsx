import type { ParkingZoneKind } from '../../../types'
import { useParkSyncStore } from '../../../stores/useParkSyncStore'

const filters: { kind: ParkingZoneKind | null; label: string }[] = [
  { kind: null, label: 'All parking' },
  { kind: 'faculty', label: 'Faculty' },
  { kind: 'outdoor-lot', label: 'Outdoor' },
  { kind: 'roadside', label: 'Roadside' },
  { kind: 'residential-college', label: 'Residential' },
  { kind: 'motorcycle', label: 'Motorcycle' },
]

interface MapFiltersProps {
  value: ParkingZoneKind | null
  onChange: (kind: ParkingZoneKind | null) => void
}

/** Shows one type of parking at a time. Types the vehicle cannot use are left out. */
export function MapFilters({ value, onChange }: MapFiltersProps) {
  const vehicle = useParkSyncStore((state) => state.vehicleType)
  const usable = filters.filter(({ kind }) => (vehicle === 'car' ? kind !== 'motorcycle' : kind === null || kind === 'motorcycle' || kind === 'outdoor-lot'))
  return (
    <div role="group" aria-label="Parking type" className="ps-scroll-none flex gap-2 overflow-x-auto px-3 py-1.5 md:flex-wrap md:overflow-visible md:pr-4 md:pl-0">
      {usable.map(({ kind, label }) => (
        <button
          key={label}
          type="button"
          aria-pressed={value === kind}
          onClick={() => onChange(kind)}
          className="ps-panel min-h-11 shrink-0 rounded-full px-4.5 text-[0.95rem] font-semibold whitespace-nowrap text-navy transition hover:text-royal-deep aria-pressed:bg-[image:var(--ps-gradient-royal)] aria-pressed:text-white"
          style={value === kind ? { background: 'var(--ps-gradient-royal)' } : undefined}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
