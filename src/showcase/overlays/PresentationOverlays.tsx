import { Bell, Database, Footprints, Radio, Route, SquareParking, UserRound, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { AvailabilityBadge } from '../../app/components/parking/AvailabilityBadge'
import { OccupancyMeter } from '../../app/components/parking/OccupancyMeter'
import { campusTotals } from '../../campus/campusTotals'
import { campusScene } from '../../campus/data/scene'
import { lineMetres } from '../../campus/projection'
import type { ParkingArea } from '../../types/parkingView'
import { availabilityLevel, formatClock, formatDistance, freeSpaces } from '../../utils/availability'
import { comparison } from '../data/comparison'
import { needsDisclosure } from '../data/overlayOptions'
import { pillars } from '../data/pillars'
import type { Scene } from '../types'
import { eventTime, flowAt, metresLeft, routeKey, routeShareAt } from '../timeline'
import type { Director } from '../useDirector'
import { useShowcaseStore } from '../useShowcaseStore'
import { FlowStrip } from './FlowStrip'

const eventIcon: Record<NonNullable<Scene['event']>['kind'], LucideIcon> = { parking: SquareParking, sensor: Radio, data: Database, driver: UserRound }
const Pill = ({ children }: { children: ReactNode }) => <span className="ps-panel inline-flex min-h-9 items-center gap-2 rounded-full px-3.5 py-1 text-sm font-semibold">{children}</span>

function AvailabilityCard({ area, areas }: { area: ParkingArea | undefined; areas: ParkingArea[] }) {
  const totals = campusTotals(areas)
  if (!area) {
    return (
      <div className="ps-panel ps-pop rounded-card px-5 py-4">
        <p className="text-sm font-semibold text-ink">Free across campus</p>
        <p className="mt-1 leading-none"><span className="ps-ink-gradient font-heading text-[2.5rem] leading-none font-extrabold tabular-nums">{totals.free}</span><span className="ml-2 text-ink">of {totals.total}</span></p>
      </div>
    )
  }
  const level = availabilityLevel(area)
  const unknown = level === 'unverified'
  return (
    <div className="ps-panel ps-pop rounded-card px-5 py-4">
      <div className="flex items-center justify-between gap-3"><p className="leading-tight font-bold whitespace-nowrap">{area.name}</p><AvailabilityBadge level={level} /></div>
      <p className="mt-2 mb-2.5 leading-none"><span key={`${area.occupiedBays}-${unknown}`} className="ps-pop inline-block font-heading text-[2.5rem] leading-none font-extrabold tabular-nums">{unknown ? '?' : freeSpaces(area)}</span><span className="ml-2 text-ink">{unknown ? `${area.totalBays} spaces` : `free of ${area.totalBays}`}</span></p>
      <OccupancyMeter zone={area} />
    </div>
  )
}

function IndustryCard({ scene }: { scene: Scene }) {
  const chosen = useShowcaseStore((state) => state.pillar)
  const id = chosen ?? scene.pillar
  if (!id) return null
  const { title, Icon, points } = pillars[id]
  return (
    <div key={id} className="ps-panel ps-pop rounded-card px-5 py-4">
      <p className="flex items-center gap-2.5 font-heading text-lg font-extrabold tracking-tight">
        <span className="grid size-9 place-items-center rounded-xl bg-[image:var(--ps-gradient-action)] text-white" aria-hidden="true"><Icon size={19} strokeWidth={2.4} /></span>
        {title}
      </p>
      <ul className="mt-2.5 space-y-1.5 text-[0.95rem] leading-snug text-ink">
        {points.map((point) => <li key={point} className="flex gap-2"><span className="mt-[0.45em] size-1.5 shrink-0 rounded-full bg-rose" aria-hidden="true" />{point}</li>)}
      </ul>
      <p className="mt-2 text-xs text-ink-muted">Industry 5.0 principle. Benefits are possible, not measured.</p>
    </div>
  )
}

interface PresentationOverlaysProps {
  director: Director
  areas: ParkingArea[]
  clock: number
  /** Editing already shows the brand in the top bar. */
  showBrand: boolean
}

/** Everything a viewer of the recording can see on top of the campus. Each part has its own switch. */
export function PresentationOverlays({ director, areas, clock, showBrand }: PresentationOverlaysProps) {
  const { scenario, scene, index } = director
  const reported = useShowcaseStore((state) => scenario.scenes.filter((item) => state.time >= eventTime(item)).length)
  const overlays = useShowcaseStore((state) => state.overlays)
  const compare = scenario.id === 'compare'
  const area = areas.find((item) => item.id === scene.areaId)
  const step = useShowcaseStore((state) => flowAt(scenario, scene, state.time))
  const flow = overlays.sensors ? step : undefined
  const share = useShowcaseStore((state) => (scene.route ? Math.round(routeShareAt(scenario, index, state.time) * 400) / 400 : 0))
  const events = scenario.scenes.slice(0, reported).flatMap((item) => (item.event ? [item.event] : [])).slice(-2)
  const route = scene.route && (scene.route.kind === 'driving' ? campusScene.driving[routeKey(scene.route)] : campusScene.walking[`${scenario.destinationId}|${scene.route.areaId}`])

  const trip = scene.route && scenario.trips?.[scene.route.areaId]
  const metres = trip ? (scene.route!.kind === 'driving' ? trip.driveMetres : trip.walkMetres) : route ? lineMetres(campusScene, route) : null

  return (
    <div className="flex h-full flex-col justify-between gap-3">
      <div className="flex w-[17rem] max-w-full flex-col items-start gap-2.5">
        {overlays.brand && showBrand && <span className="ps-panel rounded-full px-5 py-2"><img src="/branding/logo.svg" width={330} height={80} alt="ParkSync, Universiti Malaya" className="h-10 w-auto" /></span>}
        {overlays.title && <Pill><span className="grid size-6 place-items-center rounded-full bg-navy text-xs font-bold text-white">{scenario.number}</span>{scenario.name}<span className="text-ink-muted tabular-nums">{formatClock(clock)}</span></Pill>}
        {overlays.availability && !compare && <div className="w-full"><AvailabilityCard key={area?.id ?? 'campus'} area={area} areas={areas} /></div>}
        {overlays.sensors && (
          <ul aria-label="Events" className="space-y-2">
            {events.map((event) => {
              const Icon = eventIcon[event.kind] ?? Bell
              return <li key={event.text} className="ps-pop"><Pill><Icon size={16} strokeWidth={2.5} className={event.kind === 'sensor' ? 'text-[var(--ps-unverified-text)]' : event.kind === 'driver' ? 'text-rose-deep' : 'text-royal'} aria-hidden="true" />{event.text}</Pill></li>
            })}
          </ul>
        )}
        {overlays.route && scene.route && metres !== null && (
          <Pill>{scene.route.kind === 'driving' ? <Route size={16} strokeWidth={2.5} className="text-royal" aria-hidden="true" /> : <Footprints size={16} strokeWidth={2.5} className="text-rose-deep" aria-hidden="true" />}{formatDistance(metresLeft(metres, share))} {scene.route.kind === 'driving' ? 'to drive' : 'to walk'}, illustrative</Pill>
        )}
        {overlays.industry && <div className="w-full"><IndustryCard scene={scene} /></div>}
      </div>

      <div className={`flex flex-col ${compare ? '' : 'max-w-[44rem]'} items-start gap-2.5`}>
        {(overlays.caption || flow !== undefined) && (
          <div className={`ps-panel rounded-card px-6 py-4 ${compare ? 'flex w-full flex-wrap items-center justify-between gap-x-10 gap-y-3' : flow === undefined ? 'max-w-[31rem]' : 'w-full'}`}>
            {flow !== undefined && <div className={overlays.caption ? 'mb-3 border-b border-line pb-3' : ''}><FlowStrip stage={flow} /></div>}
            {overlays.caption && <div key={scene.title} className="ps-enter" role="status">
              <p className="font-heading text-[1.5rem] leading-tight font-extrabold tracking-tight">{scene.title}</p>
              <p className="mt-1 text-base leading-snug text-ink">{scene.caption}</p>
            </div>}
            {overlays.caption && compare && index > 0 && (
              <dl className="flex items-end gap-7">
                <div><dt className="text-sm text-ink">Searching</dt><dd className="font-heading text-xl font-extrabold">{formatDistance(comparison.searchMetres)}</dd></div>
                <div><dt className="text-sm text-ink">With ParkSync</dt><dd className="font-heading text-xl font-extrabold text-royal">{formatDistance(comparison.guidedMetres)}</dd></div>
                <p className="max-w-[13rem] self-end text-xs leading-snug text-ink-muted">Illustrative. Lengths of the two lines drawn here, not measured results.</p>
              </dl>
            )}
          </div>
        )}
        {(overlays.disclosure || needsDisclosure(overlays)) && <span className="ps-panel rounded-full px-4 py-1.5 text-sm font-semibold text-ink">Simulated data on a stylised UM campus</span>}
      </div>
    </div>
  )
}
