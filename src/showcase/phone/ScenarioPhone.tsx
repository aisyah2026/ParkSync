import { BellRing, Check, CircleHelp, Footprints, Search, Sparkles, SquareParking } from 'lucide-react'
import { lazy, Suspense, useMemo, type CSSProperties, type ReactNode } from 'react'
import { ParkingMarker } from '../../app/components/map/MapMarkers'
import { InstructionPanel } from '../../app/components/navigation/InstructionPanel'
import { NavigationScene } from '../../app/components/navigation/NavigationScene'
import { AlternativesComparison } from '../../app/components/parking/AlternativesComparison'
import { AvailabilityBadge } from '../../app/components/parking/AvailabilityBadge'
import { BayMap } from '../../app/components/parking/BayMap'
import { OccupancyMeter } from '../../app/components/parking/OccupancyMeter'
import { PhonePreview } from '../../app/components/parking/PhonePreview'
import { drivingSteps, findDestination, searchDestinations, useCampusMapSource, useParkingArea, useParkingAreas, useParkingOption, useParkingOptions, walkingSteps } from '../../hooks/useParkingData'
import { destinationImage } from '../../data/demo/destinations'
import type { MapPoint } from '../../types/campusMap'
import { availabilityLevel, formatClock, formatDistance, freeSpaces } from '../../utils/availability'
import { eventTime, metresLeft, routeKey, routeShareAt } from '../timeline'
import type { PhoneScreen, Scenario } from '../types'
import { useShowcaseStore } from '../useShowcaseStore'

const LiveGuidance = lazy(() => import('./LiveGuidance'))

const SCREEN = { width: 390, height: 844 }

/** Crop of the app's own map around one place, with the app's own markers. */
function PhoneMap({ centre, areaId, route }: { centre: MapPoint; areaId?: string; route?: 'driving' }) {
  const source = useCampusMapSource()
  const areas = useParkingAreas()
  const crop = { width: 900, height: (900 * SCREEN.height) / SCREEN.width }
  const x = Math.min(source.image.width * 0.92 - crop.width, Math.max(source.image.width * 0.08, centre.x - crop.width / 2))
  const y = Math.min(source.image.height * 0.94 - crop.height, Math.max(source.image.height * 0.05, centre.y - crop.height / 2))
  const scale = SCREEN.width / crop.width
  return (
    <div className="absolute inset-0 isolate" style={{ '--ps-map-scale': 0.78 } as CSSProperties}>
      <svg viewBox={`${x} ${y} ${crop.width} ${crop.height}`} className="absolute inset-0 size-full">
        <image href="/images/app/campus-map-1800.webp" width={source.image.width} height={source.image.height} />
        {route && areaId && (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d={source.driving[areaId]?.path} stroke="var(--ps-route)" strokeWidth="38" opacity="0.4" />
            <path d={source.driving[areaId]?.path} stroke="var(--ps-royal)" strokeWidth="19" />
          </g>
        )}
      </svg>
      {areas.filter((area) => !area.vehicleTypes.every((type) => type === 'motorcycle')).map((area) => {
        const at = source.parking[area.id]
        const point = at && { x: (at.x - x) * scale, y: (at.y - y) * scale }
        return point && point.x > 20 && point.x < 370 && point.y > 150 && point.y < 800 && (
          <ParkingMarker key={area.id} area={area} point={point} selected={area.id === areaId} onSelect={() => undefined} />
        )
      })}
    </div>
  )
}

const Card = ({ children }: { children: ReactNode }) => <div className="absolute inset-x-4 bottom-7 rounded-[2rem] bg-white p-5 shadow-lift">{children}</div>
const SearchPill = ({ text }: { text: string }) => (
  <div className="absolute inset-x-4 top-16 flex h-15 items-center gap-3 rounded-full bg-white px-5 text-[1.2rem] font-semibold shadow-float"><Search size={24} strokeWidth={2.6} className="text-royal" />{text}</div>
)
const Action = ({ children, tone = 'action' }: { children: ReactNode; tone?: 'action' | 'royal' }) => (
  <div className={`mt-4 flex h-15 items-center justify-center rounded-full px-7 text-[1.25rem] font-bold text-white ${tone === 'action' ? 'bg-[image:var(--ps-gradient-action)]' : 'bg-[image:var(--ps-gradient-royal)]'}`}>{children}</div>
)

interface PhoneContentProps {
  screen: PhoneScreen
  scenario: Scenario
  /** Area the current scene is about. */
  areaId: string
  chosenId: string
  clock: number
  /** Scene that is playing. */
  index: number
}

/**
 * Directions that follow the playhead: metres and minutes left shrink as the
 * car or the walker moves. The 3D scenario also gets a live map of its route.
 */
function Directions({ scenario, index, driving, totalMetres, minutes, areaId, place, goal, clock }: { scenario: Scenario; index: number; driving: boolean; totalMetres: number; minutes: number; areaId: string; place: string; goal: string; clock: number }) {
  const share = useShowcaseStore((state) => Math.round(routeShareAt(scenario, index, state.time) * 400) / 400)
  const live = scenario.scenes[index]!.shot.preset === 'cinematic3d'
  const route = scenario.scenes[index]!.route
  const key = route ? routeKey(route) : areaId
  const left = metresLeft(totalMetres, share)
  const steps = useMemo(() => (live ? [] : driving ? drivingSteps(key, place, null) : walkingSteps(scenario.destinationId, goal, areaId)), [live, driving, key, areaId, place, goal, scenario.destinationId])
  // A step begins where its own share of the trip is left, and ends where the next one begins.
  const at = Math.max(0, steps.findLastIndex((step) => 1 - share <= step.remaining + 0.0001))
  const step = steps[at]
  const toMove = left - metresLeft(totalMetres, 1 - (steps[at + 1]?.remaining ?? 0))
  const mode = driving ? 'driving' : 'walking'
  return (
    <>
      {live ? <Suspense fallback={null}><LiveGuidance scenario={scenario} index={index} place={driving ? place : goal} /></Suspense> : step && (
        <>
          <NavigationScene scene={step.scene} mode={mode} />
          <div className="absolute inset-x-3 top-15"><InstructionPanel {...step} metres={Math.max(0, toMove)} mode={mode} /></div>
        </>
      )}
      <Card>
        <div className="mb-3 h-2 overflow-hidden rounded-full bg-cloud"><span className={`block h-full rounded-full ${driving ? 'bg-royal' : 'bg-rose-deep'}`} style={{ width: `${share * 100}%` }} /></div>
        <dl className="flex justify-between text-base text-ink">
          <div><dt>Arrive</dt><dd className="font-heading text-[1.5rem] leading-tight font-extrabold whitespace-nowrap text-navy">{formatClock(clock + minutes)}</dd></div>
          <div><dt>Time left</dt><dd className="font-heading text-[1.5rem] leading-tight font-extrabold whitespace-nowrap text-navy tabular-nums">{share >= 1 ? 0 : Math.max(1, Math.ceil(minutes * (1 - share)))} min</dd></div>
          <div><dt>Distance</dt><dd className="font-heading text-[1.5rem] leading-tight font-extrabold whitespace-nowrap text-navy tabular-nums" data-testid="phone-distance">{formatDistance(left)}</dd></div>
        </dl>
        <p className="mt-2 flex items-center gap-2 text-[1.15rem] font-bold">{driving ? <SquareParking className="text-royal" size={24} /> : <Footprints className="text-rose-deep" size={24} />}{driving ? place : goal}</p>
      </Card>
    </>
  )
}

function PhoneContent({ screen, scenario, areaId, chosenId, clock, index }: PhoneContentProps) {
  const choice = scenario.scenes[index]!.choice
  const picked = useShowcaseStore((state) => (choice && state.time >= scenario.scenes[index]!.at + choice.after ? choice.areaId : null))
  // The notice comes with the change, never before it.
  const announced = useShowcaseStore((state) => state.time >= eventTime(scenario.scenes[index]!))
  const source = useCampusMapSource()
  const destination = findDestination(scenario.destinationId)!
  const { recommended, open } = useParkingOptions(destination.id)
  const area = useParkingArea(areaId)!
  const first = useParkingOption(destination.id, scenario.areaId)!
  const chosen = useParkingOption(destination.id, chosenId)!
  const place = source.landmarks[destination.id]!
  const level = availabilityLevel(area)

  switch (screen) {
    case 'search':
      return (
        <>
          <PhoneMap centre={place} />
          <SearchPill text="FSKTM" />
          <ul className="absolute inset-x-4 top-34 rounded-[1.75rem] bg-white p-3 shadow-lift">
            {[...searchDestinations('fsktm'), ...searchDestinations('chancellery')].map((item, i) => (
              <li key={item.id} className={`rounded-2xl px-4 py-3.5 ${i === 0 ? 'bg-cloud' : ''}`}><span className="block text-[1.2rem] leading-snug font-bold">{item.name}</span><span className="text-base text-ink">{item.category}</span></li>
            ))}
          </ul>
        </>
      )
    case 'map':
      return <><PhoneMap centre={place} /><SearchPill text="Where are you going?" /></>
    case 'update':
      return (
        <>
          <PhoneMap centre={source.parking[area.id] ?? place} areaId={area.id} />
          {announced && <div key={area.occupiedBays} className="ps-pop absolute inset-x-4 top-16 flex items-center gap-3.5 rounded-[1.75rem] bg-white p-4 shadow-lift">
              <span className="grid size-13 shrink-0 place-items-center rounded-2xl bg-[image:var(--ps-gradient-royal)] text-white"><BellRing size={26} /></span>
              <span><span className="block text-[1.15rem] leading-tight font-bold">Availability updated</span><span className="mt-0.5 block text-base text-ink">Just now, simulated</span></span>
            </div>}
          <Card>
            <div className="flex items-start justify-between gap-2"><span className="font-heading text-[1.5rem] leading-tight font-extrabold tracking-tight">{area.name}</span><AvailabilityBadge level={level} /></div>
            <p className="mt-2 mb-3"><span className="font-heading text-[3.6rem] leading-none font-extrabold tabular-nums">{freeSpaces(area)}</span><span className="ml-2 text-xl text-ink">of {area.totalBays} free</span></p>
            <OccupancyMeter zone={area} detailed />
          </Card>
        </>
      )
    case 'recommendation': {
      // 7A.2 §5: the engine's best eligible option only. A full, unverified
      // or incompatible facility is never labelled "Recommended" as a
      // fallback — the phone shows an honest empty state instead.
      const option = recommended && availabilityLevel(recommended.area) !== 'unverified' && availabilityLevel(recommended.area) !== 'full' ? recommended : null
      if (!option) {
        return (
          <>
            <PhoneMap centre={place} areaId={first.area.id} />
            <SearchPill text={destination.shortName} />
            <Card>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ps-tint-unverified)] px-3.5 py-1.5 text-base font-bold text-[var(--ps-unverified-text)]"><CircleHelp size={17} />Nothing to recommend</span>
              <p className="mt-2.5 font-heading text-[1.4rem] leading-tight font-extrabold tracking-tight">Every area near {destination.shortName} is full, unverified or does not suit this driver.</p>
              <p className="mt-2 text-lg text-ink">ParkSync does not suggest places it cannot verify.</p>
            </Card>
          </>
        )
      }
      return (
        <>
          <PhoneMap centre={source.parking[option.area.id] ?? place} areaId={option.area.id} />
          <SearchPill text={destination.shortName} />
          <Card>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[image:var(--ps-gradient-royal)] px-3.5 py-1.5 text-base font-bold text-white"><Sparkles size={17} />Recommended</span>
            <p className="mt-2.5 font-heading text-[1.6rem] leading-tight font-extrabold tracking-tight">{option.area.name}</p>
            <div className="mt-1.5 flex items-end justify-between">
              <span><span className="ps-ink-gradient font-heading text-[3.4rem] leading-none font-extrabold tabular-nums">{freeSpaces(option.area)}</span><span className="ml-2 text-lg text-ink">of {option.area.totalBays} free</span></span>
              <span className="flex items-center gap-1.5 pb-1 text-lg font-semibold"><Footprints size={22} className="text-royal" />{option.walkMinutes} min</span>
            </div>
            <Action>Choose this area</Action>
          </Card>
        </>
      )
    }
    case 'bay': {
      const layout = first.area.layout
      const section = layout?.sections[0]
      const bay = section?.rows.flat().find((item) => item.id === layout?.recommendedBayId)
      return (
        <div className="absolute inset-0 bg-cloud px-4 pt-17">
          <p className="font-heading text-[1.7rem] font-extrabold tracking-tight">Choose your bay</p>
          <p className="mb-3 text-lg text-ink">{first.area.name}, {section?.label}</p>
          {layout && section && <BayMap layout={layout} section={section} selectedBayId={bay?.id ?? null} onSelect={() => undefined} portrait />}
          <Card><span className="flex items-center gap-3 text-[1.35rem] font-bold"><span className="grid size-13 place-items-center rounded-2xl bg-[image:var(--ps-gradient-action)] text-white"><Check size={28} strokeWidth={3} /></span>Bay {bay?.label} is your choice</span><p className="mt-2 text-lg text-ink">Not reserved. It may be taken.</p><Action>Confirm bay {bay?.label}</Action></Card>
        </div>
      )
    }
    case 'navigate':
    case 'walk': {
      const driving = screen === 'navigate'
      const total = driving ? scenario.trips?.[chosen.area.id]?.driveMetres ?? source.driving[chosen.area.id]?.metres ?? 500 : chosen.walkMetres
      return <Directions scenario={scenario} index={index} driving={driving} totalMetres={total} minutes={driving ? chosen.driveMinutes : chosen.walkMinutes} areaId={chosen.area.id} place={chosen.area.name} goal={destination.shortName} clock={clock} />
    }
    case 'full':
    case 'unverified': {
      const full = screen === 'full'
      const options = open.filter((option) => option.area.id !== scenario.areaId).slice(0, 2)
      return (
        <>
          <PhoneMap centre={source.parking[scenario.areaId] ?? place} areaId={scenario.areaId} />
          <div className="absolute inset-0 bg-navy/35" />
          <div className="ps-sheet-in absolute inset-x-0 bottom-0 rounded-t-[2rem] bg-[#f5f8fe] px-5 pt-6 pb-8">
            <span className={`grid size-15 place-items-center rounded-2xl text-white ${full ? 'bg-[image:var(--ps-gradient-action)]' : 'bg-[var(--ps-status-unverified)]'}`}>{full ? <SquareParking size={32} /> : <CircleHelp size={32} />}</span>
            <p className="mt-3 font-heading text-[1.65rem] leading-tight font-extrabold tracking-tight">{full ? `${first.area.name} is now full` : `We can’t confirm spaces at ${first.area.name}`}</p>
            <p className="mt-1.5 mb-4 text-[1.1rem] leading-snug text-ink">{full ? `You are still going to ${destination.shortName}.` : 'Updates have stopped. Spaces there may already be taken.'}</p>
            <div style={{ zoom: 1.12 }}><AlternativesComparison options={options} value={picked} onChange={() => undefined} currentWalkMetres={first.walkMetres} /></div>
            {picked
              ? <div className="ps-pop"><Action tone="royal">Go to {options.find((option) => option.area.id === picked)?.area.name}</Action></div>
              : <p className="mt-4 text-center text-[1.15rem] font-bold text-royal-deep">{full ? 'Choose another area' : `Keep ${first.area.name}`}</p>}
          </div>
        </>
      )
    }
    case 'parked':
    case 'arrived': {
      const parked = screen === 'parked'
      return (
        <div className="absolute inset-0 grid content-center justify-items-center bg-[image:var(--ps-gradient-atmosphere)] px-6 text-center">
          <img src={parked ? chosen.area.image.src : destinationImage(destination.id).src} alt="" className="w-full" />
          <span className="mt-5 grid size-16 place-items-center rounded-full bg-[var(--ps-status-success)] text-white"><Check size={36} strokeWidth={3.2} /></span>
          <p className="mt-4 font-heading text-[2.5rem] leading-tight font-extrabold tracking-tight">{parked ? 'You’ve parked' : 'You’ve arrived'}</p>
          <p className="mt-2 text-[1.2rem] leading-snug text-ink">{parked ? chosen.area.name : destination.name}</p>
          {parked && <Action>Walk there, {formatDistance(chosen.walkMetres)}</Action>}
        </div>
      )
    }
  }
}

/** The driver's phone for the current scene, built from the app's own parts and the scenario's figures. */
export function ScenarioPhone(props: PhoneContentProps) {
  return (
    <div inert aria-hidden="true">
      <PhonePreview tight>
        <div key={props.screen} className="ps-fade-in absolute inset-0"><PhoneContent {...props} /></div>
        <span className="absolute top-4 left-8 z-10 text-[1.02rem] font-bold">{formatClock(props.clock).replace(/ .M/, '')}</span>
      </PhonePreview>
    </div>
  )
}
