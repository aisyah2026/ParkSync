import type { ParkingZone } from '../../../types'
import { availabilityLevel } from '../../../utils/availability'
import { availabilityStyle } from './availabilityStyle'

interface OccupancyMeterProps {
  zone: ParkingZone
  /** Adds the percentage and the scale below the bar. */
  detailed?: boolean
}

/** How full an area is. An unverified area shows hatching and no figure. */
export function OccupancyMeter({ zone, detailed = false }: OccupancyMeterProps) {
  const level = availabilityLevel(zone)
  const percent = Math.round((zone.occupiedBays / zone.totalBays) * 100)
  const unverified = level === 'unverified'
  return (
    <div>
      <div
        role={unverified ? 'img' : 'meter'}
        aria-label={unverified ? 'Occupancy not verified' : 'Spaces taken'}
        {...(unverified ? {} : { 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': percent, 'aria-valuetext': `${percent}% taken` })}
        className={`overflow-hidden rounded-full ${detailed ? 'h-3' : 'h-2'} ${unverified ? 'ps-hatch bg-[var(--ps-tint-unverified)]' : 'bg-powder'}`}
      >
        {!unverified && (
          <span
            className="block h-full rounded-full transition-[width] duration-700 ease-[var(--ps-ease-out)] motion-reduce:transition-none"
            style={{ width: `${percent}%`, backgroundColor: availabilityStyle[level].color }}
          />
        )}
      </div>
      {detailed && (
        <div className="mt-2 flex justify-between text-sm text-ink">
          <span>{unverified ? 'Occupancy unknown' : `${percent}% taken`}</span>
          <span>{zone.totalBays} spaces in total</span>
        </div>
      )}
    </div>
  )
}
