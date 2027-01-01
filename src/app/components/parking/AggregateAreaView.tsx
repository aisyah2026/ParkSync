import { Info } from 'lucide-react'
import type { ParkingArea } from '../../../types/parkingView'
import { availabilityLevel, freeSpaces } from '../../../utils/availability'
import { AvailabilityBadge } from './AvailabilityBadge'
import { availabilityStyle } from './availabilityStyle'

/** For areas that report one total and no bay positions. */
export function AggregateAreaView({ area }: { area: ParkingArea }) {
  const level = availabilityLevel(area)
  const unverified = level === 'unverified'
  const taken = area.occupiedBays / area.totalBays
  const arc = 'M20 110A90 90 0 0 1 200 110'
  return (
    <div className="mx-auto grid max-w-4xl items-center gap-2 md:grid-cols-2 md:gap-8">
      <img {...area.image} sizes="(min-width: 48rem) 40vw, 80vw" alt={`Stylised miniature of ${area.name} on the UM campus. Cars and markings are illustrative.`} className="ps-art-shadow mx-auto h-auto w-[78%] md:w-full" />
      <div className="ps-panel rounded-card p-6 text-center">
        <div className="relative mx-auto max-w-[15rem]">
          <svg viewBox="0 0 220 122" className="w-full" fill="none" strokeWidth="18" strokeLinecap="round" aria-hidden="true">
            <path d={arc} stroke="var(--ps-powder)" />
            {!unverified && taken > 0 && <path d={arc} pathLength={1} strokeDasharray={`${taken} 1`} stroke={availabilityStyle[level].color} />}
          </svg>
          <p className="absolute inset-x-0 bottom-0 leading-none">
            <span className="block font-heading text-5xl font-extrabold tracking-tight">{unverified ? '?' : freeSpaces(area)}</span>
            <span className="mt-1 block text-ink">{unverified ? 'not verified' : `of ${area.totalBays} free`}</span>
          </p>
        </div>
        <div className="mt-4 flex justify-center"><AvailabilityBadge level={level} /></div>
        <p className="mt-4 flex gap-3 rounded-2xl bg-cloud p-4 text-left text-[0.95rem] leading-relaxed text-ink">
          <Info size={20} className="mt-0.5 shrink-0 text-royal" aria-hidden="true" />
          This area counts vehicles in and out, so individual bays are not shown. Take any free space once you are inside.
        </p>
      </div>
    </div>
  )
}
