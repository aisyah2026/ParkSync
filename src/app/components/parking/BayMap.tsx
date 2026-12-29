import { ArrowDown, ArrowRight, LogIn, LogOut } from 'lucide-react'
import type { CSSProperties } from 'react'
import type { ParkingBay } from '../../../types'
import type { BayLayout, BaySection } from '../../../types/parkingView'
import { BayTile, type BayOrientation } from './BayTile'

interface BayMapProps {
  layout: BayLayout
  section: BaySection
  selectedBayId: string | null
  onSelect: (bay: ParkingBay) => void
  /** Turns the plan so that the lane runs down the screen. */
  portrait: boolean
}

const vehicles = ['white', 'blue', 'silver', 'white', 'pink', 'silver', 'blue']

function Gate({ kind, portrait }: { kind: 'entry' | 'exit'; portrait: boolean }) {
  const Icon = kind === 'entry' ? LogIn : LogOut
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1.5 text-xs font-bold text-white ${portrait ? '' : 'shrink-0'}`}>
      <Icon size={14} strokeWidth={2.8} aria-hidden="true" />
      {kind === 'entry' ? 'Entry' : 'Exit'}
    </span>
  )
}

/** One section of a parking area, seen from above. */
export function BayMap({ layout, section, selectedBayId, onSelect, portrait }: BayMapProps) {
  const kerbside = layout.arrangement === 'kerbside'
  // Bays beside a road run along the lane; square-on bays run across it.
  const orientation: BayOrientation = portrait === kerbside ? 'upright' : 'sideways'
  const count = section.rows[0].length
  const Arrow = portrait ? ArrowDown : ArrowRight
  const rowSize = portrait ? undefined : kerbside ? 'clamp(4.4rem, 11dvh, 5.6rem)' : 'clamp(6.2rem, 22dvh, 12rem)'

  const row = (bays: ParkingBay[], side: 0 | 1) => (
    <ul
      aria-label={`${section.label}, row ${side + 1}`}
      className="grid gap-1.5"
      style={
        (portrait
          ? { gridTemplateRows: `repeat(${count}, ${kerbside ? '6.6rem' : '3.1rem'})`, width: kerbside ? '4.4rem' : '100%' }
          : { gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`, height: rowSize }) as CSSProperties
      }
    >
      {bays.map((bay, index) => (
        <li
          key={bay.id}
          className={`border-white/80 ${portrait ? 'border-t-2 pt-1.5 first:border-t-0 first:pt-0' : 'border-l-2 pl-1.5 first:border-l-0 first:pl-0'}`}
        >
          <BayTile
            bay={bay}
            orientation={orientation}
            flipped={side === 1}
            recommended={bay.id === layout.recommendedBayId}
            selected={bay.id === selectedBayId}
            vehicle={vehicles[(index * 3 + side * 2 + section.id.charCodeAt(0)) % vehicles.length]!}
            onSelect={onSelect}
          />
        </li>
      ))}
    </ul>
  )

  const lane = (
    <div className={`flex items-center justify-between ${portrait ? 'flex-col px-1 py-2' : 'gap-4 px-1 py-[clamp(0.7rem,2.6dvh,1.5rem)]'}`}>
      <Gate kind="entry" portrait={portrait} />
      {[0, 1, 2].map((item) => (
        <Arrow key={item} size={portrait ? 22 : 26} strokeWidth={2.6} className="text-white/75" aria-hidden="true" />
      ))}
      <Gate kind="exit" portrait={portrait} />
    </div>
  )

  return (
    <div
      role="group"
      aria-label={`${section.label} bays`}
      className={`ps-asphalt rounded-[1.6rem] border-[6px] border-[#e4ecfa] p-3 shadow-lift sm:p-4 ${portrait ? `grid gap-2 ${kerbside ? 'grid-cols-[auto_minmax(0,1fr)_auto]' : 'grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]'}` : 'w-full'}`}
    >
      {row(section.rows[0], 0)}
      {lane}
      {row(section.rows[1], 1)}
    </div>
  )
}
