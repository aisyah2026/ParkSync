import { ChevronLeft, ChevronRight, Flag, Map as MapIcon, Navigation, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { CircleHelp, LogOut } from 'lucide-react'
import { CampusMap } from '../../components/map/CampusMap'
import { LandmarkMarker, LocationMarker, ParkingMarker } from '../../components/map/MapMarkers'
import { InstructionPanel } from '../../components/navigation/InstructionPanel'
import { NavigationScene } from '../../components/navigation/NavigationScene'
import { ParkingBadge } from '../../components/ParkingBadge'
import { PreviewMenu } from '../../components/parking/PreviewMenu'
import { drivingSteps, useCampusMapSource, useSimulationClock, walkingSteps } from '../../../hooks/useParkingData'
import { useSidePanels } from '../../../hooks/useMediaQuery'
import type { MapPoint } from '../../../types/campusMap'
import { formatClock, formatDistance } from '../../../utils/availability'
import { paths } from './paths'
import { useParkingArrivalStore } from '../../../stores/useParkingArrivalStore'
import { useNotificationStore } from '../../../stores/useNotificationStore'
import { useParkSyncStore } from '../../../stores/useParkSyncStore'
import { useJourney } from './useJourney'

/** Finds the position and heading at a share of a line on the map. */
function pointAlong(points: MapPoint[], share: number): { point: MapPoint; heading: number } {
  const sizes = points.slice(1).map((p, i) => Math.hypot(p.x - points[i]!.x, p.y - points[i]!.y))
  let left = share * sizes.reduce((sum, size) => sum + size, 0)
  let index = 0
  while (index < sizes.length - 1 && left > sizes[index]!) { left -= sizes[index]!; index += 1 }
  const start = points[index]!
  const next = points[index + 1] ?? start
  const t = Math.min(1, left / (sizes[index] || 1))
  const point = { x: start.x + (next.x - start.x) * t, y: start.y + (next.y - start.y) * t }
  return { point, heading: (Math.atan2(next.y - start.y, next.x - start.x) * 180) / Math.PI + 90 }
}

/** Screen 6: driving to the parking area, or walking on to the destination. */
export function NavigateScreen({ mode }: { mode: 'driving' | 'walking' }) {
  const { minutes: now } = useSimulationClock()
  const navigate = useNavigate()
  const side = useSidePanels()
  const source = useCampusMapSource()
  const { destination, option, area, bay } = useJourney()
  const vehicleType = useParkSyncStore((state) => state.vehicleType)
  const [index, setIndex] = useState(0)
  const [overview, setOverview] = useState(false)
  const [rejection, setRejection] = useState<{ advice: string; alternatives?: string[] } | null>(null)
  const driving = mode === 'driving'
  const [areaId, areaName, bayLabel] = [area?.id, area?.name ?? '', bay?.label ?? null]

  const route = destination && area ? (driving ? source.driving[area.id] : source.walking[`${destination.id}|${area.id}`]) : undefined
  const areaPoint = area && source.parking[area.id]
  const target = destination && source.landmarks[destination.id]
  const focus = useMemo(
    () => [driving ? source.currentLocation : areaPoint, driving ? areaPoint : target].filter((point) => point !== undefined),
    [driving, source, areaPoint, target],
  )
  const steps = useMemo(
    () => (!destination || !areaId ? [] : driving ? drivingSteps(areaId, areaName, bayLabel) : walkingSteps(destination.id, destination.name, areaId)),
    [driving, destination, areaId, areaName, bayLabel],
  )
  if (!destination || !option || !area || steps.length === 0) return <Navigate to={paths.map} replace />

  const totalMetres = route?.metres ?? option.walkMetres
  const step = steps[index]!
  const last = index === steps.length - 1
  const totalMinutes = driving ? option.driveMinutes : option.walkMinutes
  const minutesLeft = Math.max(1, Math.round(totalMinutes * step.remaining))
  const startTime = now + (driving ? 0 : option.driveMinutes + 2)
  const position = route ? pointAlong(route.line, 1 - step.remaining) : null
  // Parking confirmation applies exactly ONE arrival event (Phase 6C §9,
  // corrected in 6D §2A) and revalidates the whole journey at this final
  // boundary. Only a successful or already-confirmed arrival reaches the
  // parked screen; a rejection stays here with the reason and next actions —
  // never a silent bay substitution, never a wrong occupancy change.
  const finish = () => {
    if (!driving) { navigate(paths.arrived(destination.id, area.id)); return }
    const outcome = useParkingArrivalStore.getState().confirmArrival({ destinationId: destination.id, areaId: area.id, bayId: bay?.id ?? null, vehicleType })
    if (outcome.status === 'rejected') {
      setRejection({ advice: outcome.advice, alternatives: outcome.alternatives })
      return
    }
    setRejection(null)
    navigate(paths.parked(destination.id, area.id))
  }
  const round = 'ps-panel grid size-12 place-items-center rounded-full text-navy transition-colors hover:text-royal-deep'
  // Cancelling ends the journey attempt: the arrival guard is cleared so a
  // later confirmation is a fresh decision, and journey notifications are
  // forgotten so nothing leaks into the next attempt (Phase 6D §2B).
  const cancelJourney = () => {
    useParkingArrivalStore.getState().reset()
    useNotificationStore.getState().reset()
  }

  return (
    <main className="relative h-dvh overflow-hidden">
      <h1 className="sr-only">{driving ? `Driving to ${area.name}` : `Walking to ${destination.name}`}</h1>

      {overview ? (
        <CampusMap
          source={source}
          focus={focus}
          focusKey={`overview-${mode}-${side}`}
          insets={side ? { top: 150, right: 80, bottom: 230, left: 40 } : { top: 170, right: 0, bottom: 210, left: 0 }}
          routes={route ? [{ id: mode, path: route.path, kind: mode }] : []}
          currentLocation={position?.point ?? null}
        >
          {areaPoint && <ParkingMarker area={area} point={areaPoint} selected={driving} onSelect={() => setOverview(false)} />}
          {target && <LandmarkMarker destination={destination} point={target} selected onSelect={() => undefined} />}
          {position && <LocationMarker {...position} />}
        </CampusMap>
      ) : (
        <NavigationScene scene={step.scene} mode={mode} />
      )}

      {/* Next move */}
      <div className="absolute inset-x-3 top-3 z-20 md:top-5 md:right-auto md:left-5 md:max-w-[34rem]">
        <InstructionPanel {...step} mode={mode} />
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span className="ps-panel inline-flex min-h-9 items-center rounded-full px-3.5 text-xs font-semibold text-ink">{driving ? 'Illustrative route on the mapped UM campus. Simulated, not GPS.' : 'Illustrative walk on the mapped UM campus. Not GPS.'}</span>
        </div>
      </div>

      {/* Rejected parking confirmation (Phase 6D §2A): stay in the journey,
          explain the reason, offer the driver the next actions. */}
      {rejection && (
        <div role="alert" className="ps-panel ps-enter absolute inset-x-3 top-32 z-30 rounded-card p-4 md:left-5 md:right-auto md:max-w-[34rem]">
          <p className="flex items-center gap-2 font-bold text-rose-deep"><CircleHelp size={19} aria-hidden="true" />Parking not confirmed</p>
          <p className="mt-1 text-sm leading-snug text-ink">{rejection.advice}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {area.layout && rejection.alternatives?.includes('Choose another bay') && (
              <Button variant="secondary" onClick={() => navigate(paths.bays(destination.id, area.id))}>Choose another bay</Button>
            )}
            {rejection.alternatives?.includes('Choose another area with space') && (
              <Button variant="secondary" onClick={() => navigate(paths.results(destination.id))}>Choose another area</Button>
            )}
            {rejection.alternatives?.includes('Choose a verified parking area') && (
              <Button variant="secondary" onClick={() => navigate(paths.results(destination.id))}>Choose a verified area</Button>
            )}
            <Button variant="secondary" onClick={() => setRejection(null)}><LogOut size={16} aria-hidden="true" />Keep driving</Button>
          </div>
        </div>
      )}

      <div className={`absolute right-3 z-20 flex flex-col gap-2.5 md:top-5 md:right-5 md:bottom-auto ${overview ? 'bottom-[25.4rem]' : 'bottom-[15.6rem]'}`}>
        <button type="button" className={round} aria-pressed={overview} aria-label={overview ? 'Show road view' : 'Show whole route'} title={overview ? 'Show road view' : 'Show whole route'} onClick={() => setOverview((value) => !value)}>
          {overview ? <Navigation size={21} strokeWidth={2.4} aria-hidden="true" /> : <MapIcon size={21} strokeWidth={2.4} aria-hidden="true" />}
        </button>
        {driving && <div className="hidden md:block"><PreviewMenu allowScreenStates={false} side="bottom" /></div>}
        {driving && <div className="md:hidden"><PreviewMenu allowScreenStates={false} side="top" /></div>}
      </div>

      {/* Trip summary */}
      <section aria-label="Trip" className="ps-panel ps-sheet-in absolute inset-x-0 bottom-0 z-20 rounded-t-[1.9rem] px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:inset-x-5 md:bottom-5 md:mx-auto md:max-w-[62rem] md:rounded-card md:px-7 md:py-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-8">
          <dl className="flex justify-between gap-5 lg:justify-start lg:gap-7">
            <div><dt className="text-sm text-ink">Arrive</dt><dd className="font-heading text-2xl leading-tight font-extrabold whitespace-nowrap">{formatClock(startTime + totalMinutes)}</dd></div>
            <div><dt className="text-sm text-ink">Time left</dt><dd className="font-heading text-2xl leading-tight font-extrabold whitespace-nowrap">{minutesLeft} min</dd></div>
            <div><dt className="text-sm text-ink">Distance</dt><dd className="font-heading text-2xl leading-tight font-extrabold whitespace-nowrap">{formatDistance(Math.max(10, totalMetres * step.remaining))}</dd></div>
          </dl>
          <div className="flex min-w-0 flex-1 items-center gap-3 border-t border-line pt-3.5 lg:border-t-0 lg:border-l lg:py-1 lg:pl-7">
            {driving ? <ParkingBadge className="size-11" /> : <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-rose-deep text-white" aria-hidden="true"><Flag size={21} strokeWidth={2.5} /></span>}
            <p className="min-w-0 leading-snug">
              <span className="block font-bold">{driving ? area.name : destination.name}</span>
              <span className="block text-sm text-ink">{driving ? `${bay ? `Bay ${bay.label}` : 'Any free space'}, for ${destination.shortName}` : `From ${area.name}`}</span>
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button type="button" aria-label="Previous step" disabled={index === 0} onClick={() => setIndex(index - 1)} className="ps-tile grid size-12 shrink-0 place-items-center rounded-full text-royal-deep disabled:opacity-40"><ChevronLeft size={22} strokeWidth={2.6} aria-hidden="true" /></button>
            {last ? (
              <Button variant="accent" className="flex-1 px-5! whitespace-nowrap" onClick={finish}>{driving ? 'I’ve parked' : 'I’m here'}</Button>
            ) : (
              <Button className="flex-1 px-5! whitespace-nowrap" onClick={() => setIndex(index + 1)}>Next step<ChevronRight size={20} strokeWidth={2.6} aria-hidden="true" /></Button>
            )}
            <button type="button" onClick={() => { cancelJourney(); navigate(paths.details(destination.id, area.id)) }} className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-full bg-[var(--ps-tint-rose)] px-4 font-bold text-rose-deep transition-colors hover:bg-rose/20">
              <X size={19} strokeWidth={2.8} aria-hidden="true" />Exit
            </button>
          </div>
        </div>
      </section>
    </main>
  )
}
