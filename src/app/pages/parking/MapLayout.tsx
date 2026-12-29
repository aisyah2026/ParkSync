import { ChevronDown, Info, X } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { Outlet, useMatch, useNavigate } from 'react-router-dom'
import { CampusMap, type MapRouteLayer } from '../../components/map/CampusMap'
import { LandmarkMarker, LocationMarker, ParkingMarker } from '../../components/map/MapMarkers'
import { sheetHeights, type SheetSnap } from '../../components/overlay/sheet'
import { AppBar } from '../../components/parking/AppBar'
import { PreviewMenu } from '../../components/parking/PreviewMenu'
import { availabilityLegend } from '../../components/parking/availabilityLegend'
import { StatusLegend } from '../../components/parking/StatusLegend'
import { destinations, findDestination, useCampusMapSource, useParkingArea, useParkingOptions, useSuitableAreas } from '../../../hooks/useParkingData'
import { useSidePanels, useWideStage } from '../../../hooks/useMediaQuery'
import { useElementSize } from '../../../hooks/useElementSize'
import { useDesignPreviewStore } from '../../../stores/useDesignPreviewStore'
import type { ParkingZoneKind } from '../../../types'
import { MapFilters } from './MapFilters'
import { paths } from './paths'
import type { MapScreenContext } from './useMapScreen'

const REM = 16

/** Keeps one map alive behind the search, results and details panels. */
export function MapLayout() {
  const navigate = useNavigate()
  const source = useCampusMapSource()
  const side = useSidePanels()
  const wide = useWideStage()
  const { ref, width, height } = useElementSize<HTMLDivElement>()
  const resultsMatch = useMatch('/app/parking/:destinationId')
  const detailsMatch = useMatch('/app/parking/:destinationId/:areaId')
  const destination = findDestination((detailsMatch ?? resultsMatch)?.params.destinationId)
  const areaId = detailsMatch?.params.areaId
  const selectedArea = useParkingArea(areaId)
  const suitable = useSuitableAreas()
  const options = useParkingOptions(destination?.id)

  const [kind, setKind] = useState<ParkingZoneKind | null>(null)
  const [bottomPanel, setBottomPanel] = useState(0)
  const { screenState, showScreenState } = useDesignPreviewStore()
  const locationOff = screenState === 'no-location'

  const stage = areaId ? 'details' : destination ? 'results' : 'home'
  // The sheet position and the highlight belong to one step, so a new step starts fresh.
  const step = `${stage}-${destination?.id ?? ''}`
  const [sheet, setSheet] = useState<{ step: string; snap: SheetSnap } | null>(null)
  const [hover, setHover] = useState<{ step: string; id: string | null } | null>(null)
  const snap: SheetSnap = sheet?.step === step ? sheet.snap : stage === 'home' ? 'peek' : 'half'
  const hovered = hover?.step === step ? hover.id : null
  const setSnap = useCallback((next: SheetSnap) => setSheet({ step, snap: next }), [step])
  const highlight = useCallback((id: string | null) => setHover({ step, id }), [step])

  const shown = useMemo(() => {
    if (stage === 'home') return suitable.filter((area) => !kind || area.kind === kind)
    const near = [...options.open, ...options.full, ...options.unverified].map((option) => option.area)
    return selectedArea && !near.some((area) => area.id === selectedArea.id) ? [...near, selectedArea] : near
  }, [stage, suitable, kind, options, selectedArea])

  const focus = useMemo(() => {
    const at = (id: string) => source.parking[id]
    const target = destination && source.landmarks[destination.id]
    if (stage === 'details' && areaId) return [at(areaId), target].filter((point) => point !== undefined)
    if (stage === 'results') return [target, ...options.open.slice(0, side ? 4 : 2).map((option) => at(option.area.id))].filter((point) => point !== undefined)
    return side ? [...Object.values(source.landmarks), source.currentLocation] : [source.landmarks[destinations[1]!.id], source.landmarks[destinations[2]!.id], source.currentLocation].filter((point) => point !== undefined)
  }, [stage, areaId, destination, options, source, side])

  const activeId = hovered ?? areaId ?? options.recommended?.area.id
  const routes = useMemo(() => {
    if (!destination || !activeId) return []
    const layers: MapRouteLayer[] = []
    const driving = source.driving[activeId]
    const walking = source.walking[`${destination.id}|${activeId}`]
    if (driving && !locationOff) layers.push({ id: `drive-${activeId}`, path: driving.path, kind: 'driving', faded: stage === 'results' && !hovered })
    if (walking) layers.push({ id: `walk-${activeId}`, path: walking.path, kind: 'walking' })
    return layers
  }, [destination, activeId, source, stage, hovered, locationOff])

  // Mirrors --ps-panel-width and the app bar, so the map can centre in what is left.
  const panelWidth = Math.min(26 * REM, Math.max(20.5 * REM, width * 0.28))
  const insets = useMemo(
    () =>
      side
        ? { top: 96, right: 60, bottom: wide ? Math.max(bottomPanel, stage === 'home' ? 96 : 0) : 0, left: panelWidth + 24 }
        : { top: stage === 'home' ? 190 : 110, right: 56, left: 0, bottom: height * Math.min(sheetHeights[snap], sheetHeights.half) },
    [side, wide, bottomPanel, panelWidth, stage, height, snap],
  )

  /** Height of whatever covers the bottom edge, for the buttons and notes that sit above it. */
  const edge = side ? (wide ? bottomPanel : 0) : insets.bottom
  const demoArea = selectedArea ?? options.recommended?.area ?? null

  return (
    <main ref={ref} className="relative h-dvh overflow-hidden">
      <CampusMap
        source={source}
        focus={focus}
        focusKey={`${stage}-${destination?.id}-${areaId}-${side}`}
        insets={insets}
        edge={edge}
        maxScale={stage === 'details' ? 0.85 : 0.75}
        fill={stage === 'home'}
        routes={routes}
        currentLocation={locationOff ? null : source.currentLocation}
        onLocationUnavailable={() => showScreenState('no-location')}
        controls={side || snap !== 'full'}
      >
        {destinations.map((item) => {
          const point = source.landmarks[item.id]
          return point && (
            <LandmarkMarker key={item.id} destination={item} point={point} selected={item.id === destination?.id} onSelect={() => navigate(paths.results(item.id))} />
          )
        })}
        {shown.map((area) => {
          const point = source.parking[area.id]
          return point && (
            <ParkingMarker
              key={area.id}
              area={area}
              point={point}
              selected={area.id === (hovered ?? areaId)}
              onHover={stage === 'results' ? highlight : undefined}
              onSelect={() => navigate(paths.details(destination?.id ?? nearestTo(area.id, source), area.id))}
            />
          )
        })}
        {!locationOff && <LocationMarker point={source.currentLocation} heading={12} />}
      </CampusMap>

      <AppBar actions={<PreviewMenu area={demoArea} />} />

      {stage === 'home' && (
        <div className="absolute inset-x-0 top-[calc(var(--ps-appbar)+5.4rem)] z-20 md:top-[calc(var(--ps-appbar)+1.75rem)] md:left-[calc(var(--ps-panel-width)+2rem)]">
          <MapFilters value={kind} onChange={setKind} />
        </div>
      )}

      {/* Key and the note that the map is not real geography */}
      {(side || snap !== 'full') && (
        <div
          className="pointer-events-none absolute right-20 left-3 z-20 flex flex-col items-start gap-2 transition-[bottom] duration-300 md:right-19 md:left-[calc(var(--ps-panel-width)+2rem)]"
          style={{ bottom: edge + 14 }}
        >
          {wide ? (
            stage !== 'details' && (
              <div className="ps-panel rounded-full px-5 py-2.5"><StatusLegend items={availabilityLegend.map(({ id, label, symbol }) => ({ id, label, symbol }))} className="flex gap-5 whitespace-nowrap" /></div>
            )
          ) : (
            <details key={stage} className="group ps-panel pointer-events-auto rounded-3xl max-md:absolute max-md:bottom-0 max-md:left-0">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-3xl px-4 text-sm font-bold whitespace-nowrap [&::-webkit-details-marker]:hidden">
                Parking key
                <ChevronDown size={16} strokeWidth={2.6} className="text-royal transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <StatusLegend items={availabilityLegend} className="space-y-2 px-4 pb-4 whitespace-nowrap" />
            </details>
          )}
          {source.conceptual && (
            <p className="ps-panel flex min-h-11 items-center gap-2 rounded-full px-4 py-1.5 text-sm leading-tight text-ink max-md:absolute max-md:bottom-0 max-md:left-36 max-md:text-xs max-md:font-semibold">
              <Info size={16} className="shrink-0 text-royal max-md:hidden" aria-hidden="true" />
              <span className="md:hidden">Concept map</span>
              <span className="hidden md:inline">Conceptual map with simulated data. Not the real campus layout.</span>
            </p>
          )}
        </div>
      )}

      <Outlet context={{ snap, setSnap, highlight, setBottomPanel } satisfies MapScreenContext} />

      {screenState && screenState !== 'no-location' && (
        <button type="button" onClick={() => showScreenState(null)} className="ps-panel absolute top-[calc(var(--ps-appbar)+1.4rem)] right-3 z-40 flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-bold text-royal-deep md:right-4">
          <X size={16} strokeWidth={2.8} aria-hidden="true" />
          End preview
        </button>
      )}
    </main>
  )
}

/** Tapping a car park before choosing a destination uses the closest landmark on the map. */
function nearestTo(areaId: string, source: ReturnType<typeof useCampusMapSource>) {
  const paired = Object.entries(source.walking).filter(([key]) => key.endsWith(`|${areaId}`)).sort((a, b) => a[1].metres - b[1].metres)
  return paired[0]?.[0].split('|')[0] ?? destinations[0]!.id
}
