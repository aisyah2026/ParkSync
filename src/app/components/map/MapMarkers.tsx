import type { CSSProperties, ReactNode } from 'react'
import type { MapPoint } from '../../../types/campusMap'
import type { CampusDestination, ParkingArea } from '../../../types/parkingView'
import { availabilityLevel, freeSpaces } from '../../../utils/availability'
import { availabilityStyle } from '../parking/availabilityStyle'

/** Pins its children to a map position and keeps them the same size at every zoom. */
export function MapAnchor({ point, front = false, children }: { point: MapPoint; front?: boolean; children: ReactNode }) {
  return (
    <div className="ps-map-marker" style={{ left: point.x, top: point.y, zIndex: front ? 5000 : Math.round(point.y) } as CSSProperties}>
      {children}
    </div>
  )
}

interface ParkingMarkerProps {
  area: ParkingArea
  point: MapPoint
  selected?: boolean
  onSelect: () => void
  onHover?: (areaId: string | null) => void
}

export function ParkingMarker({ area, point, selected = false, onSelect, onHover }: ParkingMarkerProps) {
  const level = availabilityLevel(area)
  const { label, color, Icon } = availabilityStyle[level]
  const text = level === 'full' ? 'Full' : level === 'unverified' ? '?' : String(freeSpaces(area))
  const spoken = level === 'full' || level === 'unverified' ? label : `${freeSpaces(area)} of ${area.totalBays} free, ${label}`
  return (
    <MapAnchor point={point} front={selected}>
      <button
        type="button"
        aria-label={`${area.name}. ${spoken}`}
        aria-pressed={selected}
        onClick={onSelect}
        onPointerEnter={() => onHover?.(area.id)}
        onPointerLeave={() => onHover?.(null)}
        className={`group absolute bottom-0 left-0 flex -translate-x-1/2 flex-col items-center pb-1 transition-transform duration-300 after:absolute after:-inset-1.5 hover:scale-110 motion-reduce:transition-none ${selected ? 'scale-115 hover:scale-115' : ''}`}
        style={{ transformOrigin: '50% 100%' }}
      >
        <span
          className={`relative z-10 flex h-9 items-center gap-1.5 rounded-xl border-2 pr-2.5 pl-1 font-heading text-[1.02rem] font-extrabold tabular-nums shadow-float ${selected ? 'border-navy bg-navy text-white' : 'border-white bg-white text-navy'}`}
        >
          <span className="grid size-6.5 place-items-center rounded-lg text-white" style={{ backgroundColor: color }}>
            <Icon size={16} strokeWidth={2.8} aria-hidden="true" />
          </span>
          {text}
        </span>
        <span className={`-mt-1.5 size-3 rotate-45 rounded-[3px] ${selected ? 'bg-navy' : 'bg-white'}`} aria-hidden="true" />
      </button>
    </MapAnchor>
  )
}

interface LandmarkMarkerProps {
  destination: CampusDestination
  point: MapPoint
  selected?: boolean
  onSelect: () => void
}

/** Rose marks a place to go; blue, amber and red marks are places to park. */
export function LandmarkMarker({ destination, point, selected = false, onSelect }: LandmarkMarkerProps) {
  if (selected) {
    return (
      <MapAnchor point={point} front>
        <div className="absolute bottom-0 left-0 flex -translate-x-1/2 flex-col items-center">
          <span className="mb-1 rounded-full bg-navy px-3 py-1 text-sm font-bold whitespace-nowrap text-white shadow-float">{destination.shortName}</span>
          <img src="/images/landing/pin-destination.webp" width={360} height={484} alt="" draggable={false} className="ps-pin h-auto w-[3.4rem] max-w-none" />
        </div>
      </MapAnchor>
    )
  }
  return (
    <MapAnchor point={point}>
      <button
        type="button"
        onClick={onSelect}
        aria-label={`${destination.shortName === destination.name ? '' : `${destination.shortName}, `}${destination.name}. Find parking nearby`}
        className="group absolute top-0 left-0 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 p-2.5"
      >
        <span className="grid size-6 place-items-center rounded-full border-[3px] border-white bg-rose shadow-float transition-transform duration-300 group-hover:scale-125" aria-hidden="true">
          <span className="size-1.5 rounded-full bg-white" />
        </span>
        <span className="ps-landmark-label rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-navy shadow-soft group-hover:bg-white group-hover:text-rose-deep">
          {destination.shortName}
        </span>
      </button>
    </MapAnchor>
  )
}

export function LocationMarker({ point, heading = 0 }: { point: MapPoint; heading?: number }) {
  return (
    <MapAnchor point={point} front>
      <div className="pointer-events-none absolute grid size-20 -translate-1/2 place-items-center" role="img" aria-label="Your location">
        <span className="ps-pulse-ring absolute inset-0 rounded-full bg-[var(--ps-route)]/45" />
        <span className="grid size-10 place-items-center rounded-full border-[3px] border-white bg-[image:var(--ps-gradient-royal)] shadow-float">
          <svg viewBox="0 0 24 24" className="size-5" style={{ rotate: `${heading}deg` }} fill="#fff" aria-hidden="true">
            <path d="M12 2.5 19.5 20c.3.8-.5 1.5-1.2 1.1L12 17.6l-6.3 3.5c-.7.4-1.5-.3-1.2-1.1Z" />
          </svg>
        </span>
      </div>
    </MapAnchor>
  )
}
