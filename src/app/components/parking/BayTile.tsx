import { Check, CircleHelp, Lock, Star } from 'lucide-react'
import type { ParkingBay } from '../../../types'

export type BayOrientation = 'upright' | 'sideways'

interface BayTileProps {
  bay: ParkingBay
  orientation: BayOrientation
  /** Turns the vehicle round for the facing row. */
  flipped: boolean
  recommended: boolean
  selected: boolean
  /** Which vehicle picture to show when the bay is taken. */
  vehicle: string
  onSelect: (bay: ParkingBay) => void
}

const base = 'relative flex items-center justify-center rounded-xl font-heading font-extrabold'

/**
 * One parking bay. Only available bays are buttons. The others are plain
 * pictures with a text description, so they never look or act selectable.
 */
export function BayTile({ bay, orientation, flipped, recommended, selected, vehicle, onSelect }: BayTileProps) {
  const upright = orientation === 'upright'
  const motorcycle = bay.vehicleTypes.every((type) => type === 'motorcycle')
  const size = upright ? 'h-full w-full flex-col gap-1' : 'h-full w-full gap-2'
  const label = <span className="text-sm leading-none">{bay.label}</span>

  if (bay.status === 'available') {
    const look = selected
      ? 'z-10 bg-[image:var(--ps-gradient-action)] text-white shadow-action ring-3 ring-white'
      : recommended
        ? 'bg-[image:var(--ps-gradient-royal)] text-white shadow-soft ring-3 ring-[var(--ps-route)]/70 hover:brightness-110'
        : 'border-2 border-white bg-white/92 text-royal-deep hover:bg-white hover:shadow-float'
    return (
      <button
        type="button"
        aria-pressed={selected}
        aria-label={`Bay ${bay.label}, available${recommended ? ', recommended' : ''}${selected ? ', selected' : ''}`}
        onClick={() => onSelect(bay)}
        className={`${base} ${size} ${look} transition duration-200 active:scale-95 motion-reduce:transform-none`}
      >
        {selected ? <Check size={20} strokeWidth={3.4} aria-hidden="true" /> : recommended ? <Star size={18} fill="currentColor" aria-hidden="true" /> : null}
        {label}
      </button>
    )
  }

  if (bay.status === 'restricted' || bay.status === 'reserved') {
    return (
      <div role="img" aria-label={`Bay ${bay.label}, restricted`} className={`${base} ${size} border-2 border-dashed border-white/55 bg-navy/25 text-white`}>
        <Lock size={17} strokeWidth={2.6} aria-hidden="true" />
        {label}
      </div>
    )
  }

  if (bay.status === 'unverified' || bay.status === 'unknown') {
    return (
      <div role="img" aria-label={`Bay ${bay.label}, not verified`} className={`${base} ${size} border-2 border-dashed border-[var(--ps-status-unverified)] bg-[#e6e1f5] text-[var(--ps-unverified-text)]`}>
        <CircleHelp size={18} strokeWidth={2.6} aria-hidden="true" />
        {label}
      </div>
    )
  }

  const turn = upright ? (flipped ? 180 : 0) : flipped ? -90 : 90
  return (
    <div role="img" aria-label={`Bay ${bay.label}, occupied`} className={`${base} h-full w-full`}>
      <img
        src={`/images/app/top-${motorcycle ? (vehicle === 'pink' ? 'moto-pink' : 'moto') : vehicle}.webp`}
        alt=""
        draggable={false}
        loading="lazy"
        className={`absolute top-1/2 left-1/2 -translate-1/2 drop-shadow-[0_5px_4px_rgb(30_45_85/0.35)] ${upright ? 'h-[88%] w-auto max-w-[92%] object-contain' : motorcycle ? 'h-20 w-auto max-w-none' : 'h-[5.4rem] w-auto max-w-none lg:h-[7.4rem]'}`}
        style={{ rotate: `${turn}deg` }}
      />
      <span className="absolute right-0.5 bottom-0.5 rounded-md bg-navy/60 px-1 py-0.5 text-[0.68rem] leading-none text-white">{bay.label}</span>
    </div>
  )
}
