import { LocateOff } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { LoadingState } from '../../components/LoadingState'
import { JourneyPanel } from '../../components/overlay/JourneyPanel'
import { DestinationSearch } from '../../components/parking/DestinationSearch'
import { destinations, searchDestinations, useParkingAreas } from '../../../hooks/useParkingData'
import { useSidePanels } from '../../../hooks/useMediaQuery'
import { useDesignPreviewStore } from '../../../stores/useDesignPreviewStore'
import { useMapScreen } from './useMapScreen'
import { paths } from './paths'

/** Screen 2: the campus map and destination search. */
export function MapHomeScreen() {
  const navigate = useNavigate()
  const side = useSidePanels()
  const { snap, setSnap } = useMapScreen()
  const { screenState, showScreenState } = useDesignPreviewStore()
  const [query, setQuery] = useState('')
  const [fieldKey, setFieldKey] = useState(0)
  const areaCount = useParkingAreas().length
  const nothingFound = query.trim() !== '' && searchDestinations(query).length === 0
  const clear = () => { setQuery(''); setFieldKey((key) => key + 1) }

  const search = (
    <DestinationSearch
      key={fieldKey}
      search={searchDestinations}
      onQueryChange={(text) => {
        setQuery(text)
        if (!side && text) setSnap('half')
      }}
      onSelect={(destination) => navigate(paths.results(destination.id))}
    />
  )

  let content = (
    <>
      <h2 className="mt-1 text-sm font-bold text-ink md:mt-5">Campus destinations</h2>
      <ul className="mt-2 grid gap-1.5">
        {destinations.map((destination) => (
          <li key={destination.id}>
            <Link to={paths.results(destination.id)} className="group flex min-h-14 items-center gap-3 rounded-2xl px-2 py-2 transition-colors hover:bg-white">
              <span className="grid size-10 shrink-0 place-items-center rounded-full border-[3px] border-white bg-rose/90 shadow-soft" aria-hidden="true">
                <span className="size-2 rounded-full bg-white" />
              </span>
              <span className="min-w-0">
                <span className="block leading-snug font-semibold group-hover:text-royal-deep">{destination.name}</span>
                <span className="block text-sm text-ink">{destination.category}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
  if (screenState === 'loading') content = <LoadingState label="Loading the campus map…" cards={4} />
  else if (screenState === 'error') content = <ErrorState compact onRetry={() => showScreenState(null)} />
  else if (screenState === 'no-parking' || nothingFound) {
    content = nothingFound ? (
      <EmptyState
        compact
        role="status"
        illustration="empty"
        title={`No match for “${query.trim()}”`}
        description="Try a building, faculty or college name, or a short name such as DTC or KK10."
        action={<Button variant="secondary" onClick={clear}>See all destinations</Button>}
      />
    ) : (
      <EmptyState compact illustration="empty" title="Choose a destination first" description="Open a destination to preview the “no suitable parking” screen." />
    )
  }

  return (
    <>
      {!side && <div className="absolute inset-x-3 top-[calc(var(--ps-appbar)+1.25rem)] z-30">{search}</div>}
      <JourneyPanel title={side ? 'Find parking' : 'Where to?'} snap={snap} onSnapChange={setSnap}>
        {side && <div className="sticky top-0 z-10 -mx-1 bg-[linear-gradient(180deg,#f9fbff_78%,transparent)] px-1 pb-3">{search}</div>}
        {screenState === 'no-location' && <LocationNotice onDismiss={() => showScreenState(null)} />}
        {content}
        <p className="mt-5 text-xs leading-relaxed text-ink-muted">Demonstration with {areaCount} parking areas on a geographically informed campus. Capacities, layouts and permissions are simulated, not official UM data.</p>
      </JourneyPanel>
    </>
  )
}

/** Shown when the driver's position is not available. Everything else keeps working. */
export function LocationNotice({ onDismiss }: { onDismiss: () => void }) {
  return (
    <section role="status" className="ps-card mb-4 rounded-3xl p-4 text-center">
      <div className="relative mx-auto w-44">
        <img src="/images/app/state-location.webp" width={1000} height={717} alt="" className="ps-art-shadow h-auto w-full" />
        <span className="absolute top-[4%] left-1/2 grid size-12 -translate-x-1/2 place-items-center rounded-full border-4 border-white bg-rose-deep text-white shadow-float" aria-hidden="true">
          <LocateOff size={22} strokeWidth={2.6} />
        </span>
      </div>
      <h2 className="mt-2 font-heading text-lg font-extrabold">We can’t see where you are</h2>
      <p className="mt-1 text-[0.95rem] leading-snug text-ink">You can still choose a destination and compare parking. Turn on location in your browser settings to see driving routes.</p>
      <Button size="sm" className="mt-3" onClick={onDismiss}>Try again</Button>
    </section>
  )
}
