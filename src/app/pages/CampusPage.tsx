import { Box, Info, PanelLeftClose, PanelLeftOpen, Smartphone, Wifi } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { campusScene as scene } from '../../campus/data/scene'
import { AreaLayer } from '../../campus/layers/AreaLayer'
import { DetectionLayer } from '../../campus/layers/DetectionLayer'
import { AreaMarkers, HubMarker, LandmarkLabels, SensorNote } from '../../campus/layers/markers'
import { HUB } from '../../campus/layers/hub'
import { RouteLayer } from '../../campus/layers/RouteLayer'
import { ConnectivityLayer, SensorLayer } from '../../campus/layers/SensorLayer'
import { TrafficLayer } from '../../campus/layers/TrafficLayer'
import { useSceneClock } from '../../campus/layers/useSceneClock'
import { campusPanelTitle } from '../../campus/campusPanelTitle'
import { defaultLayers } from '../../campus/layerOptions'
import { CampusPanelBody, CampusPanelLink } from '../../campus/panels/CampusPanel'
import { LayerPanel } from '../../campus/panels/LayerPanel'
import { ViewControls } from '../../campus/panels/ViewControls'
import { ViewDock, type DockSize } from '../../campus/panels/ViewDock'
import type { CampusLayerId, CampusViewMode, ScenePoint } from '../../campus/types'
import { useCampusExplorer } from '../../campus/useCampusExplorer'
import { CampusViewport } from '../../campus/viewport/CampusViewport'
import type { CameraHandle, Shot } from '../../campus/viewport/shot'
import { useElementSize } from '../../hooks/useElementSize'
import { useFullscreen } from '../../hooks/useFullscreen'
import { useReducedMotion, useSidePanels, useWideStage } from '../../hooks/useMediaQuery'
import { destinations } from '../../hooks/useParkingData'
import type { ParkingBay } from '../../types'
import { ButtonLink } from '../components/ButtonLink'
import { FloatingBar } from '../components/FloatingBar'
import { LocationMarker } from '../components/map/MapMarkers'
import { JourneyPanel } from '../components/overlay/JourneyPanel'
import { sheetHeights, type SheetSnap } from '../components/overlay/sheet'
import { availabilityLegend } from '../components/parking/availabilityLegend'
import { StatusLegend } from '../components/parking/StatusLegend'
import { project } from '../../campus/projection'
import { Campus3DView } from '../../campus/Campus3DView'
import { MapCredit } from '../../campus/MapCredit'
import { webglReliable } from '../../geography/webgl'

const REM = 16
const closeUps: CampusViewMode[] = ['bay', 'street']

/** Explore the campus. The scene fills the screen and every panel can be put away. */
export function CampusPage() {
  const root = useRef<HTMLDivElement>(null)
  const camera = useRef<CameraHandle>(null)
  const side = useSidePanels()
  const wide = useWideStage()
  const reduced = useReducedMotion()
  const fullscreen = useFullscreen(root)
  const { ref: frame, width, height } = useElementSize<HTMLDivElement>()
  const explorer = useCampusExplorer()
  const { mode, landmark, area, areas, view, go } = explorer

  const [layers, setLayers] = useState(defaultLayers)
  // The 3D campus opens first where a graphics card can draw it. `?scene=3d` or
  // `?scene=light` in the address decides otherwise. Neither touches the simulation.
  const [scene3d, setScene3d] = useState(() => { const asked = new URLSearchParams(window.location.search).get('scene'); return asked === '3d' || (asked !== 'light' && webglReliable()) })
  const [layersOpen, setLayersOpen] = useState(false)
  const [panelOpen, setPanelOpen] = useState(true)
  const [sheet, setSheet] = useState<{ mode: CampusViewMode; snap: SheetSnap }>({ mode, snap: 'peek' })
  const [bay, setBay] = useState<ParkingBay | null>(null)
  const snap: SheetSnap = sheet.mode === mode ? sheet.snap : mode === 'overview' || mode === 'street' || mode === 'aerial' ? 'peek' : 'half'
  useEffect(() => {
    if (!layersOpen) return
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setLayersOpen(false) }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [layersOpen])
  const clock = useSceneClock(layers.vehicles && !reduced)

  const inspected = bay?.zoneId === area.id ? bay : null
  const showRoute = mode === 'route' || mode === 'street'
  const drive = scene.driving[mode === 'street' ? 'demo-faculty-a' : area.id]
  const walk = mode === 'route' ? scene.walking[`${landmark.id}|${area.id}`] : undefined
  const traffic = view.wide && layers.vehicles

  const idle: CampusLayerId[] = [
    ...(view.wide ? [] : (['vehicles'] as const)),
    ...(showRoute ? [] : (['driving', 'walking'] as const)),
    ...(mode === 'street' ? (['walking'] as const) : []),
    ...(closeUps.includes(mode) ? (['labels', 'parking', 'occupancy', 'connectivity'] as const) : []),
    ...(mode === 'street' ? (['sensors'] as const) : []),
    ...(view.bare ? [] : (['landscaping'] as const)),
  ]

  const panelWidth = Math.min(26 * REM, Math.max(20.5 * REM, width * 0.28))
  const insets = side
    ? { top: 84, right: 70, bottom: 84, left: panelOpen ? panelWidth + 16 : 0 }
    : { top: 130, right: 0, bottom: height * Math.min(sheetHeights[snap], sheetHeights.half), left: 0 }
  // The view switch fits the room beside the panel, so nothing is cut off or covered.
  const dockLeft = panelOpen ? panelWidth + 32 : 16
  const room = side ? width - 80 - dockLeft : width - 24
  const dockSize: DockSize = room < 560 ? 'stacked' : room < 770 ? 'labels' : room < 920 ? 'compact' : 'full'
  const stacked = dockSize === 'stacked'
  // In a narrow place the 3D scene shows its own row of buttons, and this one would repeat it.
  const toggle3d = !(scene3d && stacked)
  const focus: ScenePoint | undefined =
    mode === 'landmark' ? scene.landmarks[landmark.id]
      : mode === 'parking' ? scene.areas[area.id]?.centre
        : mode === 'bay' ? scene.closeUp.focusSensor
          : mode === 'route' ? middle(drive?.[0], scene.areas[area.id]?.centre, scene.landmarks[landmark.id])
            : side ? undefined : undefined

  const turn = (step: 1 | -1) => {
    if (mode === 'landmark') go({ landmark: at(destinations, landmark, step).id })
    else go({ area: at(areas, area, step).id })
  }
  const labels = layers.labels && !closeUps.includes(mode)
  const { title, eyebrow } = campusPanelTitle(explorer)
  const collapse = side && (
    <button type="button" aria-label="Hide panel" title="Hide panel" onClick={() => setPanelOpen(false)} className="-mr-1.5 grid size-11 shrink-0 place-items-center rounded-full text-ink hover:bg-white">
      <PanelLeftClose size={20} aria-hidden="true" />
    </button>
  )

  return (
    <div ref={root} className="ps-parking-app bg-powder font-body text-navy">
      <main ref={frame} className="relative h-dvh overflow-hidden">
        <FloatingBar>
          <ButtonLink to="/app/map" variant="accent" size="sm" className="min-h-11! whitespace-nowrap">
            <Smartphone size={18} aria-hidden="true" />
            <span className="max-sm:sr-only">Open parking app</span><span className="sm:hidden" aria-hidden="true">App</span>
          </ButtonLink>
        </FloatingBar>

        {scene3d ? (
          <div className="absolute inset-0 z-0" data-scene3d>
            <Campus3DView
              inset={side ? { left: panelOpen ? panelWidth + 32 : panelWidth, right: 80 } : { left: 12, right: 12 }}
              buttonsClass={side ? 'top-[calc(var(--ps-appbar)+1.5rem)]' : 'top-[calc(var(--ps-appbar)+6rem)]'}
              onClose={() => setScene3d(false)}
              controls={camera}
              landmarkId={mode === 'landmark' ? landmark.id : null}
              focusParkingId={mode === 'parking' || mode === 'bay' ? area.id : null}
              look={mode === 'bay' || mode === 'street' || mode === 'aerial' ? mode : null}
              guide={mode === 'route' ? { areaId: area.id, landmarkId: landmark.id } : null}
              onSelectParking={(id) => go({ mode: 'parking', area: id })}
              onSelectLandmark={(id) => { go({ mode: 'landmark', landmark: id }) }}
            />
          </div>
        ) : (
        <CampusViewport
          view={view}
          focus={focus}
          zoom={!side ? (view.wide ? 1.25 : 1.05) : panelOpen ? (view.wide ? 1 : 1.18) : view.wide ? 1 : 1.08}
          insets={insets}
          bare={!layers.landscaping}
          drift={mode === 'aerial'}
          camera={camera}
          ground={(shot) => (
            <>
              {layers.occupancy && !closeUps.includes(mode) && <AreaLayer scene={scene} view={shot.view} scale={shot.scale} areas={areas} focusId={mode === 'parking' ? area.id : null} />}
              {showRoute && layers.driving && drive && <RouteLayer view={shot.view} scale={shot.scale} line={drive} kind="driving" />}
              {layers.walking && walk && <RouteLayer view={shot.view} scale={shot.scale} line={walk} kind="walking" />}
              {traffic && shot.view.wide && <TrafficLayer scene={scene} view={shot.view} clock={clock} density={0.62} />}
              {layers.sensors && !closeUps.includes(mode) && <SensorLayer scene={scene} view={shot.view} scale={shot.scale} areas={areas} />}
              {layers.connectivity && !closeUps.includes(mode) && <ConnectivityLayer scene={scene} view={shot.view} scale={shot.scale} areas={areas} />}
              {mode === 'bay' && <DetectionLayer scene={scene} view={shot.view} scale={shot.scale} state="free" sending={layers.sensors} />}
            </>
          )}
          markers={(shot) => (
            <>
              {labels && <LandmarkLabels shot={shot} scene={scene} destinations={destinations} avoid={layers.parking ? areas : []} selectedId={mode === 'landmark' || mode === 'route' ? landmark.id : null} only={mode === 'route'} onSelect={(id) => go({ mode: 'landmark', landmark: id })} />}
              {layers.parking && !closeUps.includes(mode) && (
                <AreaMarkers shot={shot} scene={scene} areas={mode === 'route' ? [area] : areas} selectedId={mode === 'parking' || mode === 'route' ? area.id : null} onSelect={(id) => go({ mode: 'parking', area: id })} />
              )}
              {layers.connectivity && !closeUps.includes(mode) && <HubMarker shot={shot} at={HUB} icon={<Wifi size={18} strokeWidth={2.6} />} label="Network hub" />}
              {mode === 'route' && <StartMarker shot={shot} />}
              {mode === 'bay' && <SensorNote shot={shot} at={scene.closeUp.focusSensor}>{inspected ? `Bay ${inspected.label}: free` : 'Sensor reads: free'}</SensorNote>}
            </>
          )}
        />
        )}


        {(!side || panelOpen) && (
          <JourneyPanel title={title} eyebrow={eyebrow} fit snap={snap} onSnapChange={(next) => setSheet({ mode, snap: next })} action={collapse} footer={CampusPanelLink({ explorer })}>
            <CampusPanelBody explorer={explorer} bay={inspected} onBay={setBay} />
          </JourneyPanel>
        )}
        {side && !panelOpen && <h1 className="sr-only">{title}</h1>}
        {side && !panelOpen && (
          <button type="button" onClick={() => setPanelOpen(true)} className="ps-panel absolute top-[calc(var(--ps-appbar)+1.75rem)] left-4 z-30 flex min-h-12 items-center gap-2.5 rounded-full px-5 font-bold">
            <PanelLeftOpen size={20} className="text-royal" aria-hidden="true" />{title}
          </button>
        )}

        {/* View switch: under the bar on phones, along the bottom elsewhere */}
        <div className={`absolute inset-x-3 top-[calc(var(--ps-appbar)+1.25rem)] z-20 md:inset-x-auto md:top-auto md:right-20 md:bottom-4 flex gap-2 ${stacked ? 'flex-col items-start' : 'justify-center'}`} style={side ? { left: dockLeft } : undefined}>
          <ViewDock size={dockSize} value={mode} onChange={(next) => go({ mode: next })} />
          {toggle3d && <button
            type="button"
            aria-pressed={scene3d}
            onClick={() => { setLayersOpen(false); setScene3d((v) => !v) }}
            className={`flex min-h-11 shrink-0 items-center self-center gap-2 rounded-full px-4 text-[0.95rem] font-bold transition shadow-soft ${scene3d ? "bg-[image:var(--ps-gradient-royal)] text-white" : "bg-white/90 text-navy"}`}
          >
            <Box size={18} aria-hidden="true" />3D
          </button>}
        </div>

        {/* Key and disclosure */}
        <div className="pointer-events-none absolute right-20 z-10 flex flex-col items-start gap-2" style={side ? { left: dockLeft, bottom: stacked ? (toggle3d ? 152 : 96) : 80 } : { left: 12, bottom: insets.bottom + 12 }}>
          {wide && layers.parking && view.wide && !(mode === 'overview' && panelOpen) && (
            <div className="ps-panel rounded-full px-5 py-2"><StatusLegend items={availabilityLegend.map(({ id, label, symbol }) => ({ id, label, symbol }))} className="flex gap-5 whitespace-nowrap" /></div>
          )}
          <p className="ps-panel flex min-h-9 items-center gap-2 rounded-full px-4 py-1.5 text-sm leading-tight text-ink">
            <Info size={15} className="shrink-0 text-royal" aria-hidden="true" />
            {scene3d ? (
              <span>
                <span className="lg:hidden">3D campus, simulated parking. </span>
                <span className="hidden lg:inline">Geographically informed 3D campus with simulated parking information. </span>
                <MapCredit />
              </span>
            ) : (
              <span>
                <span className="lg:hidden">Stylised UM campus, simulated parking. </span>
                <span className="hidden lg:inline">Light view of the geographically informed campus, stylised, with simulated parking. </span>
                <MapCredit />
              </span>
            )}
          </p>
        </div>

        {(side || snap !== 'full') && (
          <div className="absolute right-3 z-30 flex items-start gap-2.5 max-md:bottom-[var(--edge)] md:top-[calc(var(--ps-appbar)+1.75rem)] md:right-4" style={{ '--edge': `${insets.bottom + 12}px` } as CSSProperties}>
            {layersOpen && side && <div className="max-h-[calc(100dvh-7.5rem)] overflow-hidden rounded-card"><LayerPanel layers={layers} idle={idle} onChange={(id, on) => setLayers((current) => ({ ...current, [id]: on }))} onClose={() => setLayersOpen(false)} /></div>}
            <ViewControls
              onZoomIn={() => camera.current?.zoomIn()}
              onZoomOut={() => camera.current?.zoomOut()}
              onRecenter={() => camera.current?.refit()}
              onTurn={mode === 'landmark' || mode === 'parking' ? turn : null}
              turnLabel={mode === 'landmark' ? 'landmark' : 'parking area'}
              fullscreen={fullscreen}
              layersOpen={layersOpen}
              onLayers={scene3d ? null : () => setLayersOpen((open) => !open)}
            />
          </div>
        )}
        {layersOpen && !side && (
          <div className="absolute inset-0 z-50 grid place-items-center bg-navy/25 p-4" onClick={(event) => { if (event.target === event.currentTarget) setLayersOpen(false) }}>
            <div className="flex max-h-[80dvh]"><LayerPanel layers={layers} idle={idle} onChange={(id, on) => setLayers((current) => ({ ...current, [id]: on }))} onClose={() => setLayersOpen(false)} /></div>
          </div>
        )}
      </main>
    </div>
  )
}

const at = <Item,>(list: Item[], current: Item, step: number) => list[(list.indexOf(current) + step + list.length) % list.length]!

/** Middle of the box around the given positions. */
function middle(...points: (ScenePoint | undefined)[]): ScenePoint {
  const known = points.filter((point) => point !== undefined)
  const xs = known.map((point) => point[0])
  const ys = known.map((point) => point[1])
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
}

/** Beside UM Central, where the illustrated routes begin. */
function StartMarker({ shot }: { shot: Shot }) {
  const point = project(shot.view, scene.start)
  return point && <LocationMarker point={point} heading={12} />
}
