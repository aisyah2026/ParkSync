import { ChevronRight, Clock, Footprints, Sparkles, UsersRound } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { ParkingOption } from '../../../types/parkingView'
import { availabilityLevel, formatDistance, freeSpaces, kindLabel, permissionText } from '../../../utils/availability'
import { Badge } from '../Badge'
import { AvailabilityBadge } from './AvailabilityBadge'
import { OccupancyMeter } from './OccupancyMeter'
import { VehicleIcons } from './VehicleIcons'

interface ParkingResultCardProps {
  option: ParkingOption
  to: string
  /** `featured` adds the picture, permissions and vehicle types. */
  variant?: 'featured' | 'compact'
  /** Lets the map highlight the same area. */
  onHighlight?: (areaId: string | null) => void
}

function Fact({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span className="text-royal" aria-hidden="true">{icon}</span>
      {children}
    </span>
  )
}

/** The figure reads as unknown when the reading is not verified. It never shows a count as free. */
export function SpacesFigure({ option, large = false }: { option: ParkingOption; large?: boolean }) {
  const { area } = option
  const unverified = availabilityLevel(area) === 'unverified'
  return (
    <span className="block leading-none">
      <span className={`font-heading font-extrabold tracking-tight tabular-nums text-navy ${large ? 'text-[2.6rem]' : 'text-[1.7rem]'}`}>
        {unverified ? '?' : freeSpaces(area)}
      </span>
      <span className={`text-ink ${large ? 'ml-2 text-base' : 'mt-1 block text-xs'}`}>
        {unverified ? `${area.totalBays} spaces` : `${large ? 'free ' : ''}of ${area.totalBays}${large ? '' : ' free'}`}
      </span>
    </span>
  )
}

export function ParkingResultCard({ option, to, variant = 'compact', onHighlight }: ParkingResultCardProps) {
  const { area, walkMetres, walkMinutes, recommended } = option
  const level = availabilityLevel(area)
  const highlight = {
    onPointerEnter: () => onHighlight?.(area.id),
    onPointerLeave: () => onHighlight?.(null),
    onFocus: () => onHighlight?.(area.id),
    onBlur: () => onHighlight?.(null),
  }

  if (variant === 'featured') {
    return (
      <Link to={to} {...highlight} className="ps-card group block overflow-hidden rounded-card transition duration-300 hover:shadow-float">
        <span className="relative block bg-[linear-gradient(180deg,#d3e2fb_0%,#ffffff_100%)] px-6 pt-4">
          <img {...area.image} sizes="24rem" alt="" className="ps-art-shadow mx-auto h-auto w-[58%] md:w-[80%] transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transform-none" />
          {recommended && (
            <span className="absolute top-3.5 left-3.5 inline-flex items-center gap-1.5 rounded-full bg-[image:var(--ps-gradient-royal)] py-1.5 pr-3.5 pl-3 text-sm font-bold text-white shadow-soft">
              <Sparkles size={15} aria-hidden="true" />
              Recommended
            </span>
          )}
        </span>
        <span className="relative block p-5 pt-3">
          <span className="flex items-start justify-between gap-3">
            <span>
              <span className="block font-heading text-xl leading-tight font-extrabold tracking-tight">{area.name}</span>
              <span className="mt-0.5 block text-sm text-ink">{kindLabel[area.kind]}</span>
            </span>
            <AvailabilityBadge level={level} />
          </span>
          <span className="mt-3 block"><SpacesFigure option={option} large /></span>
          <span className="mt-3 block"><OccupancyMeter zone={area} /></span>
          <span className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-[0.95rem] font-medium text-navy">
            <Fact icon={<Footprints size={18} />}>{formatDistance(walkMetres)}</Fact>
            <Fact icon={<Clock size={18} />}>{walkMinutes} min walk</Fact>
            <Fact icon={<UsersRound size={18} />}>{permissionText(area.permissions)}</Fact>
            <VehicleIcons types={area.vehicleTypes} />
          </span>
        </span>
      </Link>
    )
  }

  return (
    <Link to={to} {...highlight} className="ps-card group block rounded-3xl p-4 transition duration-300 hover:shadow-float">
      <span className="flex items-start gap-3">
        <span className="min-w-0 flex-1">
          <span className="block font-bold leading-snug">{area.name}</span>
          <span className="mt-0.5 block text-sm text-ink">
            {kindLabel[area.kind]}
          </span>
        </span>
        <span className="shrink-0 text-right"><SpacesFigure option={option} /></span>
      </span>
      <span className="mt-3 flex items-end justify-between gap-2">
        <span className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-medium text-navy">
          {recommended ? <Badge tone="info"><Sparkles size={14} aria-hidden="true" />Recommended</Badge> : <AvailabilityBadge level={level} />}
          <Fact icon={<Footprints size={16} />}>
            {formatDistance(walkMetres)}, {walkMinutes} min
          </Fact>
          <VehicleIcons types={area.vehicleTypes} />
        </span>
        <ChevronRight size={20} className="mb-1 shrink-0 text-royal transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
      <span className="mt-2 block text-xs text-ink-muted">For {permissionText(area.permissions).toLowerCase()}</span>
    </Link>
  )
}

