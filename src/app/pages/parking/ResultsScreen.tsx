import { SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { ButtonLink } from '../../components/ButtonLink'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { LoadingState } from '../../components/LoadingState'
import { JourneyPanel } from '../../components/overlay/JourneyPanel'
import { ParkingResultCard } from '../../components/parking/ParkingResultCard'
import { useDesignPreviewStore } from '../../../stores/useDesignPreviewStore'
import { useParkSyncStore } from '../../../stores/useParkSyncStore'
import type { ParkingOption } from '../../../types/parkingView'
import { roleLabel, vehicleLabel } from '../../../utils/availability'
import { LocationNotice } from './MapHomeScreen'
import { useMapScreen } from './useMapScreen'
import { paths } from './paths'
import { useRecommendations } from '../../../hooks/useParkingData'
import { useJourney } from './useJourney'

/** Screen 3: parking near the destination. */
export function ResultsScreen() {
  const { snap, setSnap, highlight } = useMapScreen()
  const { destination, options } = useJourney()
  const recommendation = useRecommendations(destination?.id)
  const { userRole, vehicleType } = useParkSyncStore()
  const { screenState, showScreenState } = useDesignPreviewStore()
  const [view, setView] = useState<'best' | 'all'>('best')

  if (!destination) {
    return (
      <JourneyPanel title="Destination not found" backTo={paths.map} snap={snap} onSnapChange={setSnap}>
        <EmptyState compact illustration="empty" title="We don’t know that place yet" description="It may have been removed from this prototype." action={<ButtonLink to={paths.map}>See all destinations</ButtonLink>} />
      </JourneyPanel>
    )
  }

  const { open, full, unverified } = options
  // The engine's ranked list replaces the hand-made first-available pick;
  // its best option leads and the explanation states the reason.
  const recommended = recommendation.best?.option ?? null
  const bestExplanation = recommendation.best?.explanation
  const alternatives = recommendation.ranked.filter((r) => r.option.area.id !== recommended?.area.id).map((r) => r.option)
  const total = open.length + full.length + unverified.length
  const card = (option: ParkingOption, variant?: 'featured') => (
    <li key={option.area.id}>
      <ParkingResultCard option={option} variant={variant} to={paths.details(destination.id, option.area.id)} onHighlight={highlight} />
    </li>
  )
  const group = (title: string, items: ParkingOption[], note?: string) =>
    items.length > 0 && (
      <section className="mt-6">
        <h2 className="font-heading text-lg font-extrabold tracking-tight">{title}</h2>
        {note && <p className="mt-0.5 text-sm text-ink">{note}</p>}
        <ul className="mt-3 space-y-3">{items.map((option) => card(option))}</ul>
      </section>
    )

  let content
  if (screenState === 'loading') content = <LoadingState label="Checking parking nearby…" cards={4} />
  else if (screenState === 'error') content = <ErrorState compact onRetry={() => showScreenState(null)} action={<ButtonLink to={paths.map} variant="secondary">Back to the map</ButtonLink>} />
  else if (screenState === 'no-parking' || total === 0) {
    content = (
      <EmptyState
        compact
        role="status"
        illustration="empty"
        title={`No suitable parking near ${destination.shortName}`}
        description={`None of the nearby areas accept a ${vehicleLabel[vehicleType].toLowerCase()} with a ${roleLabel[userRole].toLowerCase()} permit. Check your role and vehicle at the top of the screen, or try a destination close by.`}
        action={<ButtonLink to={paths.map}>Choose another destination</ButtonLink>}
      />
    )
  } else {
    content = (
      <>
        <div className="flex rounded-full bg-powder p-1" role="group" aria-label="Which areas to show">
          {([['best', 'Recommended'], ['all', `All suitable (${total})`]] as const).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)} className="min-h-11 flex-1 rounded-full text-[0.95rem] font-semibold text-ink transition aria-pressed:bg-white aria-pressed:text-royal-deep aria-pressed:shadow-soft">
              {label}
            </button>
          ))}
        </div>
        {screenState === 'no-location' && <div className="mt-4"><LocationNotice onDismiss={() => showScreenState(null)} /></div>}
        {view === 'best' ? (
          <>
            {recommended ? (
              <>
                <p className="mt-4 flex items-start gap-2 rounded-3xl bg-[var(--ps-tint-royal)] px-4 py-3 text-sm leading-snug font-semibold text-navy" role="status">
                  <SlidersHorizontal size={15} className="mt-0.5 shrink-0 text-royal" aria-hidden="true" />
                  {bestExplanation ?? 'Best verified option for your role and vehicle.'}
                </p>
                <ul className="mt-3">{card(recommended, 'featured')}</ul>
              </>
            ) : (
              <EmptyState compact illustration="full" title="Every suitable area is full or unverified" description="Spaces free up all the time. Try again shortly, or look near another destination." action={<ButtonLink to={paths.map} variant="secondary">Back to the map</ButtonLink>} />
            )}
            {group('Alternatives', alternatives.slice(0, 2), 'Ranked by the same balance of walk and availability')}
          </>
        ) : (
          <>
            {group('Space available', open)}
            {group('Not verified', unverified, 'Recent readings are missing, so spaces may be taken')}
            {group('Full right now', full)}
          </>
        )}
        <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-ink-muted">
          <SlidersHorizontal size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          Showing areas for a {roleLabel[userRole].toLowerCase()} with a {vehicleLabel[vehicleType].toLowerCase()}. Free spaces come from the simulation. Walking distances are illustrative and follow mapped campus paths. They are not verified.
        </p>
      </>
    )
  }

  return (
    <JourneyPanel key={destination.id} title={destination.name} eyebrow="Parking near" backTo={paths.map} backLabel="Back to the map" snap={snap} onSnapChange={setSnap}>
      {content}
    </JourneyPanel>
  )
}
