import { ArrowUpRight, CarFront, ChevronRight, Footprints, Route, Scan, SquareParking } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '../../app/components/Button'
import { ButtonLink } from '../../app/components/ButtonLink'
import { AvailabilityBadge } from '../../app/components/parking/AvailabilityBadge'
import { BayMap } from '../../app/components/parking/BayMap'
import { DestinationSearch } from '../../app/components/parking/DestinationSearch'
import { OccupancyMeter } from '../../app/components/parking/OccupancyMeter'
import { paths } from '../../app/pages/parking/paths'
import { destinations, nearbyAreas, searchDestinations, useSimulationClock } from '../../hooks/useParkingData'
import type { ParkingBay } from '../../types'
import type { ParkingArea } from '../../types/parkingView'
import { availabilityLevel, formatClock, formatDistance, freeSpaces, kindLabel, permissionText } from '../../utils/availability'
import { conceptScene } from '../data/scene'
import { landmarkView, viewpoint } from '../data/viewpoints'
import { lineMetres } from '../projection'
import type { CampusExplorer } from '../useCampusExplorer'
import { CampusCounter } from './CampusCounter'

const Heading = ({ children }: { children: ReactNode }) => <h2 className="mb-1.5 text-sm font-bold text-ink">{children}</h2>

function AreaRow({ area, onOpen, note }: { area: ParkingArea; onOpen: () => void; note?: string }) {
  const level = availabilityLevel(area)
  const unknown = level === 'unverified'
  return (
    <li>
      <button type="button" onClick={onOpen} className="group flex min-h-14 w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-white">
        <span className="min-w-0 flex-1">
          <span className="block leading-tight font-semibold">{area.name}</span>
          <span className="block text-sm text-ink">{note ?? kindLabel[area.kind]}</span>
        </span>
        <span className="text-right leading-none"><strong className="font-heading text-xl font-extrabold tabular-nums">{unknown ? '?' : freeSpaces(area)}</strong><span className="block pt-1 text-xs text-ink">{unknown ? 'not verified' : 'free'}</span></span>
        <ChevronRight size={18} className="shrink-0 text-royal" aria-hidden="true" />
      </button>
    </li>
  )
}

function OverviewPanel({ explorer }: { explorer: CampusExplorer }) {
  const { go, areas } = explorer
  return (
    <div className="space-y-5">
      <DestinationSearch label="Search landmarks" search={searchDestinations} onSelect={(item) => go({ mode: 'landmark', landmark: item.id })} />
      <CampusCounter areas={areas} />
      <div>
        <Heading>Campus landmarks</Heading>
        <ul className="-mx-2">
          {destinations.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => go({ mode: 'landmark', landmark: item.id })} className="group flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors hover:bg-white">
                <img src={viewpoint(landmarkView(item.id)).image.thumb} width={320} height={200} loading="lazy" alt="" className="h-13 w-[5.2rem] shrink-0 rounded-xl border-2 border-white object-cover shadow-soft" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[0.95rem] leading-snug font-semibold">{item.name}</span>
                  <span className="block text-sm text-ink">{item.category}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** Walking distance on the drawing. Areas without a line come last. */
const walkMetres = (landmarkId: string, areaId: string) => {
  const line = conceptScene.walking[`${landmarkId}|${areaId}`]
  return line ? lineMetres(conceptScene, line) : Infinity
}

function LandmarkPanel({ explorer }: { explorer: CampusExplorer }) {
  const { go, landmark, areas } = explorer
  const near = (nearbyAreas[landmark.id] ?? []).map((id) => areas.find((area) => area.id === id)).filter((area) => area !== undefined).sort((a, b) => walkMetres(landmark.id, a.id) - walkMetres(landmark.id, b.id))
  return (
    <div className="space-y-5">
      <p className="leading-relaxed text-ink">{landmark.id === 'umcentral'
          ? 'This is a stylised miniature. The outlines of the bus shelters come from the map. Their height, posts and signs are illustrative.'
          : 'This is a stylised miniature. Its position comes from OpenStreetMap, and details such as window spacing are illustrative.'}</p>
      <div>
        <Heading>Parking nearby, simulated</Heading>
        <ul className="-mx-2">
          {near.map((area) => {
            const metres = walkMetres(landmark.id, area.id)
            return <AreaRow key={area.id} area={area} note={metres < Infinity ? `${formatDistance(metres)} on foot, illustrative` : undefined} onOpen={() => go({ mode: 'parking', area: area.id })} />
          })}
        </ul>
      </div>
      <Button variant="secondary" fullWidth onClick={() => go({ mode: 'route' })}><Route size={19} aria-hidden="true" />Show a route here</Button>
    </div>
  )
}

function ParkingPanel({ explorer }: { explorer: CampusExplorer }) {
  const { minutes: now } = useSimulationClock()
  const { area, go } = explorer
  const level = availabilityLevel(area)
  const unknown = level === 'unverified'
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <p className="leading-none">
          <span className="font-heading text-[2.9rem] leading-none font-extrabold tracking-tight tabular-nums">{unknown ? '?' : freeSpaces(area)}</span>
          <span className="ml-2 text-ink">{unknown ? `${area.totalBays} spaces` : `free of ${area.totalBays}`}</span>
        </p>
        <AvailabilityBadge level={level} />
      </div>
      <OccupancyMeter zone={area} detailed />
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[0.95rem]">
        <dt className="text-ink">Type</dt><dd className="font-semibold">{kindLabel[area.kind]}</dd>
        <dt className="text-ink">Who can park</dt><dd className="font-semibold">{permissionText(area.permissions)}</dd>
        <dt className="text-ink">Reading</dt><dd className="font-semibold">{unknown ? `Not verified since ${formatClock(now - area.updatedMinutesAgo)}` : `Verified ${area.updatedMinutesAgo} min ago, simulated`}</dd>
      </dl>
      <div className="grid grid-cols-2 gap-2.5">
        <Button variant="secondary" className="px-3!" onClick={() => go({ mode: 'bay' })}><Scan size={18} aria-hidden="true" />See bays</Button>
        <Button variant="secondary" className="px-3!" onClick={() => go({ mode: 'route' })}><Route size={18} aria-hidden="true" />Route</Button>
      </div>
    </div>
  )
}

function BayPanel({ explorer, bay, onBay }: { explorer: CampusExplorer; bay: ParkingBay | null; onBay: (bay: ParkingBay) => void }) {
  const { area, go } = explorer
  const [sectionId, setSectionId] = useState<string | null>(null)
  if (!area.layout) {
    return (
      <div className="space-y-4">
        <p className="leading-relaxed text-ink">{area.name} counts vehicles at the entrance, so it has no bay-by-bay readings.</p>
        <Button variant="secondary" fullWidth onClick={() => go({ mode: 'bay', area: 'demo-faculty-a' })}>See the bays in Faculty zone A</Button>
      </div>
    )
  }
  const section = area.layout.sections.find((item) => item.id === sectionId) ?? area.layout.sections[0]!
  return (
    <div className="space-y-4">
      <p className="text-[0.95rem] leading-relaxed text-ink">
        {bay ? <><strong className="text-navy">Bay {bay.label} is free.</strong> Its simulated sensor reports an empty space.</> : 'Choose a free bay to inspect it. This does not select it for your trip.'}
      </p>
      <div className="ps-scroll-none -mx-1 flex gap-1.5 overflow-x-auto p-1" role="group" aria-label="Sections">
        {area.layout.sections.map((item) => (
          <button key={item.id} type="button" aria-pressed={item.id === section.id} onClick={() => setSectionId(item.id)} className={`min-h-11 min-w-11 shrink-0 rounded-full px-4 text-sm font-bold ${item.id === section.id ? 'bg-[image:var(--ps-gradient-royal)] text-white' : 'bg-white text-navy shadow-soft'}`}>{item.id}</button>
        ))}
      </div>
      <BayMap layout={area.layout} section={section} selectedBayId={bay?.id ?? null} onSelect={onBay} portrait />
      <p className="text-sm leading-relaxed text-ink-muted">The picture beside this plan is an illustration of a sensor in a bay. It does not show this exact area.</p>
    </div>
  )
}

function RoutePanel({ explorer }: { explorer: CampusExplorer }) {
  const { area, landmark, areas, go } = explorer
  const drive = conceptScene.driving[area.id]
  const walk = conceptScene.walking[`${landmark.id}|${area.id}`]
  const near = (nearbyAreas[landmark.id] ?? []).map((id) => areas.find((item) => item.id === id)).filter((item) => item !== undefined)
  const select = 'mt-1 block min-h-12 w-full rounded-2xl border-2 border-sky-soft bg-white px-3 font-semibold text-navy'
  return (
    <div className="space-y-4">
      <label className="block text-sm font-semibold text-ink">Going to
        <select className={select} value={landmark.id} onChange={(event) => go({ landmark: event.target.value })}>
          {destinations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label className="block text-sm font-semibold text-ink">Parking at
        <select className={select} value={area.id} onChange={(event) => go({ area: event.target.value })}>
          {(near.includes(area) ? near : [area, ...near]).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <dl className="ps-card divide-y divide-line rounded-3xl px-4">
        <div className="flex items-center gap-3 py-3"><CarFront size={22} className="text-royal" aria-hidden="true" /><dt className="flex-1 font-semibold">Drive</dt><dd className="font-heading text-xl font-extrabold">{drive ? formatDistance(lineMetres(conceptScene, drive)) : 'No route'}</dd></div>
        <div className="flex items-center gap-3 py-3"><Footprints size={22} className="text-rose-deep" aria-hidden="true" /><dt className="flex-1 font-semibold">Walk</dt><dd className="font-heading text-xl font-extrabold">{walk ? formatDistance(lineMetres(conceptScene, walk)) : 'No route'}</dd></div>
      </dl>
      <p className="text-sm leading-relaxed text-ink-muted">Illustrative routes on an invented street layout. These are not directions.</p>
    </div>
  )
}

function StreetPanel() {
  return (
    <div className="space-y-4">
      <p className="leading-relaxed text-ink">Geographically informed 3D campus with simulated parking information. Use the 3D toggle to orbit, zoom and focus on any landmark.</p>
      <ButtonLink to={paths.drive('fsktm', 'demo-faculty-a')} variant="secondary" className="w-full">See directions in the app<ArrowUpRight size={19} aria-hidden="true" /></ButtonLink>
    </div>
  )
}

/** Information about whatever the camera is looking at. */
export function CampusPanelBody({ explorer, bay, onBay }: { explorer: CampusExplorer; bay: ParkingBay | null; onBay: (bay: ParkingBay) => void }) {
  switch (explorer.mode) {
    case 'overview': return <OverviewPanel explorer={explorer} />
    case 'landmark': return <LandmarkPanel explorer={explorer} />
    case 'parking': return <ParkingPanel explorer={explorer} />
    case 'bay': return <BayPanel key={explorer.area.id} explorer={explorer} bay={bay} onBay={onBay} />
    case 'route': return <RoutePanel explorer={explorer} />
    case 'street': return <StreetPanel />
    case 'aerial': return <CampusCounter areas={explorer.areas} />
  }
}

/** The link that carries the current view into the driver's app. */
export function CampusPanelLink({ explorer }: { explorer: CampusExplorer }) {
  const { mode, landmark, area } = explorer
  if (mode === 'landmark') return <ButtonLink to={paths.results(landmark.id)} variant="accent" className="w-full"><SquareParking size={19} aria-hidden="true" />Find parking in the app</ButtonLink>
  if (mode === 'parking' || mode === 'route') return <ButtonLink to={paths.details(landmark.id, area.id)} variant="accent" className="w-full"><SquareParking size={19} aria-hidden="true" />Open in the app</ButtonLink>
  if (mode === 'bay' && area.layout) return <ButtonLink to={paths.bays(landmark.id, area.id)} variant="accent" className="w-full"><SquareParking size={19} aria-hidden="true" />Choose a bay in the app</ButtonLink>
  return null
}
