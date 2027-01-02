import { Box, ArrowRight, Car, CircleCheck, CircleHelp, Clock, Footprints, Navigation, Star, UsersRound } from 'lucide-react'
import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ButtonLink } from '../../components/ButtonLink'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { LoadingState } from '../../components/LoadingState'
import { JourneyPanel } from '../../components/overlay/JourneyPanel'
import { AvailabilityBadge } from '../../components/parking/AvailabilityBadge'
import { OccupancyMeter } from '../../components/parking/OccupancyMeter'
import { ParkingResultCard, SpacesFigure } from '../../components/parking/ParkingResultCard'
import { useSimulationClock } from '../../../hooks/useParkingData'
import { recommendBay } from '../../../simulation/recommendation'
import { useElementSize } from '../../../hooks/useElementSize'
import { useWideStage } from '../../../hooks/useMediaQuery'
import { useDesignPreviewStore } from '../../../stores/useDesignPreviewStore'
import { useParkSyncStore } from '../../../stores/useParkSyncStore'
import type { ParkingOption } from '../../../types/parkingView'
import { availabilityLevel, formatClock, formatDistance, kindLabel, vehicleLabel } from '../../../utils/availability'
import { useMapScreen } from './useMapScreen'
import { paths } from './paths'
import { useJourney } from './useJourney'

const Predictions = lazy(() => import('./Predictions'))

function Fact({ icon, label, wide = false, children }: { icon: ReactNode; label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`relative pl-8 ${wide ? 'col-span-2' : ''}`}>
      <dt className="text-sm text-ink"><span className="absolute top-0.5 left-0 text-royal" aria-hidden="true">{icon}</span>{label}</dt>
      <dd className="leading-snug font-semibold">{children}</dd>
    </div>
  )
}

/** Screen 4: one parking area, with its current reading and predictions. */
export function DetailsScreen() {
  const { minutes: now } = useSimulationClock()
  const { snap, setSnap, highlight } = useMapScreen()
  const { destination, options, option, area, bay } = useJourney()
  const { screenState, showScreenState } = useDesignPreviewStore()
  const wide = useWideStage()

  if (!destination || !option || !area) {
    return (
      <JourneyPanel title="Parking area not found" backTo={paths.map} snap={snap} onSnapChange={setSnap}>
        <EmptyState compact illustration="empty" title="This area isn’t in the prototype" action={<ButtonLink to={paths.map}>Back to the map</ButtonLink>} />
      </JourneyPanel>
    )
  }

  const level = availabilityLevel(area)
  const unverified = level === 'unverified'
  const full = level === 'full'
  const alternatives = options.open.filter((item) => item.area.id !== area.id).slice(0, 2)
  const back = paths.results(destination.id)
  // Phase 6D.1 section 3: role/vehicle-aware bay suggestion from the shared
  // engine; the layout's legacy recommendedBayId is no longer used.
  const { userRole: detailRole, vehicleType: detailVehicle } = useParkSyncStore.getState()
  const engineBay = recommendBay(area, detailRole, detailVehicle, bay?.id ?? null)
  const suggested = engineBay ? area.layout?.sections.flatMap((section) => section.rows.flat()).find((item) => item.id === engineBay.bayId) : null

  if (screenState === 'loading' || screenState === 'error' || screenState === 'no-parking') {
    return (
      <JourneyPanel title={area.name} eyebrow={`For ${destination.shortName}`} backTo={back} snap={snap} onSnapChange={setSnap}>
        {screenState === 'loading' ? <LoadingState label="Checking this area…" cards={3} /> : screenState === 'error' ? <ErrorState compact onRetry={() => showScreenState(null)} action={<ButtonLink to={back} variant="secondary">Back to results</ButtonLink>} /> : <EmptyState compact illustration="empty" title="This area doesn’t suit your vehicle" description="Go back to see areas that do." action={<ButtonLink to={back}>Back to results</ButtonLink>} />}
      </JourneyPanel>
    )
  }

  return (
    <>
      <JourneyPanel
        key={area.id}
        title={area.name}
        eyebrow={`For ${destination.shortName}`}
        backTo={back}
        backLabel="Back to results"
        snap={snap}
        onSnapChange={setSnap}
        footer={
          <div className="flex gap-2.5">
            {area.layout && !full && !unverified && (
              <ButtonLink to={paths.bays(destination.id, area.id)} variant="secondary" className="flex-1 px-4! whitespace-nowrap">{bay ? 'Change bay' : 'Choose a bay'}</ButtonLink>
            )}
            {(full || unverified) && <ButtonLink to={back} className="flex-1 px-4! whitespace-nowrap">See alternatives</ButtonLink>}
            <ButtonLink to={paths.drive(destination.id, area.id)} variant={full || unverified ? 'secondary' : 'accent'} className="flex-1 px-4! whitespace-nowrap">
              <Navigation size={19} fill="currentColor" aria-hidden="true" />
              {full || unverified ? 'Go anyway' : 'Navigate'}
            </ButtonLink>
          </div>
        }
      >
        <div className="relative overflow-hidden rounded-card bg-[linear-gradient(180deg,#cfe0fa_0%,#f1f6ff_100%)] px-6 pt-3">
          <img {...area.image} sizes="26rem" alt={`Stylised miniature of ${area.name} on the UM campus. Cars and markings are illustrative.`} className="ps-art-shadow mx-auto h-auto w-[52%] pb-2 md:w-[78%]" />
          <span className="absolute top-3.5 right-3.5"><AvailabilityBadge level={level} /></span>
        </div>

        <section aria-label="Current availability" className="mt-4">
          <p className="text-sm font-semibold text-ink">Right now, simulated</p>
          <div className="mt-1 mb-3"><SpacesFigure option={option} large /></div>
          <OccupancyMeter zone={area} detailed />
          <p className={`mt-3 flex items-start gap-2 text-sm leading-snug ${unverified ? 'text-[var(--ps-unverified-text)]' : 'text-ink'}`}>
            {unverified ? <CircleHelp size={18} className="shrink-0" aria-hidden="true" /> : <CircleCheck size={18} className="shrink-0 text-[var(--ps-status-success)]" aria-hidden="true" />}
            {unverified
              ? `Not verified. Last confirmed at ${formatClock(now - area.updatedMinutesAgo)}, ${area.updatedMinutesAgo} minutes ago. Spaces may already be taken.`
              : `Verified. Updated ${area.updatedMinutesAgo === 0 ? 'just now' : `${area.updatedMinutesAgo} min ago`}.`}
          </p>
        </section>

        <dl className="mt-5 grid grid-cols-2 gap-x-3 gap-y-4 border-t border-line pt-5">
          <Fact icon={<Footprints size={20} />} label="Walk">{formatDistance(option.walkMetres)}, {option.walkMinutes} min</Fact>
          <Fact icon={<Clock size={20} />} label="Drive">{screenState === 'no-location' ? 'Needs location' : `${option.driveMinutes} min`}</Fact>
          <Fact icon={<Car size={20} />} label="Vehicles">{area.vehicleTypes.map((type) => vehicleLabel[type]).join(', ')}</Fact>
          <Fact icon={<Star size={20} />} label="Type">{kindLabel[area.kind]}</Fact>
          <Fact wide icon={<UsersRound size={20} />} label="Who can park">{area.accessNote}</Fact>
        </dl>
        <p className="mt-3 text-xs leading-relaxed text-ink-muted">The walk and the drive follow mapped campus roads and paths as an illustration. They are not GPS directions.</p>
        <Link to={`/campus?view=parking&landmark=${destination.id}&area=${area.id.replace('demo-', '')}`} className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-royal hover:underline"><Box size={18} aria-hidden="true" />See it on the Interactive Campus</Link>

        {!full && !unverified && (
          <section className="mt-5">
            {suggested ? (
              <Link to={paths.bays(destination.id, area.id)} className="ps-card group flex items-center gap-4 rounded-3xl p-3.5 transition hover:shadow-float">
                <span className={`grid h-14 w-12 shrink-0 place-items-center rounded-xl font-heading text-lg font-extrabold text-white ${bay ? 'bg-[image:var(--ps-gradient-action)]' : 'bg-[image:var(--ps-gradient-royal)]'}`}>{suggested.label}</span>
                <span className="flex-1">
                  <span className="block font-bold">{bay ? 'Your chosen bay' : 'Recommended bay'}</span>
                  <span className="block text-sm text-ink">See the layout. Bays can’t be reserved.</span>
                </span>
                <ArrowRight size={20} className="text-royal" aria-hidden="true" />
              </Link>
            ) : (
              <Link to={paths.bays(destination.id, area.id)} className="ps-card flex items-center gap-4 rounded-3xl p-4 transition hover:shadow-float">
                <span className="flex-1">
                  <span className="block font-bold">Total count only</span>
                  <span className="block text-sm leading-snug text-ink">This area doesn’t report individual bays. Take any free space.</span>
                </span>
                <ArrowRight size={20} className="text-royal" aria-hidden="true" />
              </Link>
            )}
          </section>
        )}

        {!wide && (
          <div className="mt-7 space-y-8">
            <Suspense fallback={<LoadingState label="Loading predictions…" />}><Predictions option={option} /></Suspense>
          </div>
        )}

        {alternatives.length > 0 && (
          <section className="mt-7">
            <h2 className="font-heading text-lg font-extrabold tracking-tight">Other options nearby</h2>
            <ul className="mt-3 space-y-3">
              {alternatives.map((item) => <li key={item.area.id}><ParkingResultCard option={item} to={paths.details(destination.id, item.area.id)} onHighlight={highlight} /></li>)}
            </ul>
          </section>
        )}
      </JourneyPanel>
      {wide && <PredictionStage option={option} />}
    </>
  )
}

/** On wide screens the charts float below the map instead of in the side panel. */
function PredictionStage({ option }: { option: ParkingOption }) {
  const { setBottomPanel } = useMapScreen()
  const { ref, height } = useElementSize<HTMLDivElement>()
  useEffect(() => {
    setBottomPanel(height + 20)
    return () => setBottomPanel(0)
  }, [height, setBottomPanel])
  return (
    <div ref={ref} className="ps-panel ps-enter absolute right-4 bottom-4 left-[calc(var(--ps-panel-width)+2rem)] z-20 grid min-h-[19rem] grid-cols-2 gap-10 rounded-card px-7 py-5">
      <Suspense fallback={<div className="col-span-2"><LoadingState label="Loading predictions…" /></div>}><Predictions option={option} /></Suspense>
    </div>
  )
}
