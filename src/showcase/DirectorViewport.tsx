import { CloudCog, Wifi } from 'lucide-react'
import type { Ref, RefObject } from 'react'
import type { MapInsets } from '../app/components/map/useMapCamera'
import { campusScene as scene, driveOf } from '../campus/data/scene'
import { AreaLayer } from '../campus/layers/AreaLayer'
import { DetectionLayer } from '../campus/layers/DetectionLayer'
import { AreaMarkers, HubMarker, LandmarkLabels, SensorNote } from '../campus/layers/markers'
import { HUB } from '../campus/layers/hub'
import { RouteLayer } from '../campus/layers/RouteLayer'
import { ConnectivityLayer, SensorLayer } from '../campus/layers/SensorLayer'
import { TrafficLayer } from '../campus/layers/TrafficLayer'
import { pathCursor, project } from '../campus/projection'
import type { ScenePoint, Viewpoint } from '../campus/types'
import { CampusViewport } from '../campus/viewport/CampusViewport'
import type { CameraHandle, Shot } from '../campus/viewport/shot'
import { CinematicViewport } from './CinematicViewport'
import { MapAnchor } from '../app/components/map/MapMarkers'
import { destinations } from '../hooks/useParkingData'
import type { ParkingArea } from '../types/parkingView'
import { availabilityLevel } from '../utils/availability'
import { shotView } from './data/cameraPresets'
import { GUIDED_SECONDS, guidedTrip, SEARCH_SECONDS, searchStops, searchStopShares, searchTrip } from './data/comparison'
import { routeKey, sceneShare } from './timeline'
import type { Director } from './useDirector'
import { useShowcaseStore } from './useShowcaseStore'

interface DirectorViewportProps {
  director: Director
  areas: ParkingArea[]
  clock: RefObject<number>
  insets: MapInsets
  /** 0 is day, 1 is dusk. */
  dusk: number
  zoom: number
  markerSize?: number
  camera?: Ref<CameraHandle>
}

/** Follows the playhead by itself, so only the route redraws while playing. */
function PlayedRoute({ director, shot }: { director: Director; shot: Shot }) {
  const { scenario, scene: current, index } = director
  const share = useShowcaseStore((state) => sceneShare(scenario, index, state.time))
  const { route } = current
  const line = route && (route.kind === 'driving' ? scene.driving[routeKey(route)] : scene.walking[`${scenario.destinationId}|${route.areaId}`])
  if (!route || !line) return null
  // A scene without start and end shares shows the route alone.
  // At road level the camera itself is the car.
  const at = route.from === undefined || ['street', 'follow'].includes(current.shot.preset) ? undefined : route.from + ((route.to ?? 1) - route.from) * share
  return <RouteLayer view={shot.view} scale={shot.scale} line={line} kind={route.kind} share={at} />
}

function PlayedTrip({ kind, shot }: { kind: 'guided' | 'searching'; shot: Shot }) {
  const share = useShowcaseStore((state) => Math.min(1, state.time / (kind === 'guided' ? GUIDED_SECONDS : SEARCH_SECONDS)))
  return kind === 'guided'
    ? <RouteLayer view={shot.view} scale={shot.scale} line={guidedTrip} kind="driving" share={share} />
    : <RouteLayer view={shot.view} scale={shot.scale} line={searchTrip} kind="searching" share={share} vehicle="pink" />
}

/** Without ParkSync, a driver learns that an area is full only on arrival. */
function FoundFull({ shot, areas }: { shot: Shot; areas: ParkingArea[] }) {
  const found = useShowcaseStore((state) => searchStops.filter((id) => state.time / SEARCH_SECONDS >= searchStopShares[id]!).length)
  return <AreaMarkers shot={shot} scene={scene} areas={areas.filter((area) => searchStops.slice(0, found).includes(area.id))} />
}

/** The production viewport: the campus viewport with whatever the current scene needs. */
export function DirectorViewport(props: DirectorViewportProps) {
  // The cinema scenario runs in the live 3D campus. The other seven use still
  // pictures rendered from the same 3D campus, which any laptop can show.
  if (props.director.scenario.id === 'cinema') return <CinematicViewport director={props.director} />
  return (
    <>
      {props.director.scenario.id === 'compare' ? <CompareViewport {...props} /> : <SceneViewport {...props} />}
      {/* The licence of the map outlines asks for this credit. */}
      <p className="pointer-events-none absolute right-2 bottom-1 z-10 text-[11px] leading-none font-semibold text-navy/75">Map outlines © OpenStreetMap contributors, Overture Maps</p>
    </>
  )
}

function SceneViewport({ director, areas, clock, insets, dusk, zoom, markerSize, camera }: DirectorViewportProps) {
  const { scenario, scene: current, playing } = director
  const controls = useShowcaseStore((state) => state.controls)
  const settings = useShowcaseStore((state) => state.camera)
  const overlays = useShowcaseStore((state) => state.overlays)
  const shot = settings.shot ?? current.shot
  const seconds = useShowcaseStore((state) => (shot.preset === 'flythrough' ? Math.floor(state.time) : 0))
  const detection = controls.sensorsOnline ? current.detection : current.detection && 'offline'
  const view = shotView(shot, scenario, detection === 'occupied', seconds, (id) => {
    const area = areas.find((item) => item.id === id)
    return !!area && availabilityLevel(area) !== 'unverified' && area.occupiedBays / area.totalBays > 0.9
  })
  const closeUp = shot.preset === 'bay' || shot.preset === 'sensor'
  const roadLevel = shot.preset === 'street' || shot.preset === 'follow'
  const focusArea = shot.preset === 'area' ? (shot.target ?? scenario.areaId) : null
  const landmarkId = shot.preset === 'landmark' ? (shot.target ?? scenario.destinationId) : null
  const focus: ScenePoint | undefined = closeUp ? scene.closeUp.focusSensor : focusArea ? scene.areas[focusArea]?.centre : landmarkId ? scene.landmarks[landmarkId] : shot.preset === 'follow' ? FOLLOWED_CAR : undefined
  const subject = shot.preset === 'aerial' && !settings.shot && !focus ? subjectOf(view, director) : null
  const network = overlays.sensors && (controls.showData || current.flow === 3 || (scenario.id === 'sensor' && view.wide))
  const sensors = overlays.sensors && (controls.showSensors || network || current.flow === 4)

  return (
    <CampusViewport
      view={view}
      focus={subject?.focus ?? focus}
      zoom={zoom * settings.zoom * (subject?.zoom ?? 1)}
      insets={insets}
      dusk={dusk}
      markerSize={markerSize}
      drift={playing}
      dissolveMs={settings.transition * 1000}
      camera={camera}
      ground={(at) => (
        <>
          {overlays.availability && !closeUp && !roadLevel && (focusArea || scenario.id === 'peak') && <AreaLayer scene={scene} view={at.view} scale={at.scale} areas={focusArea ? areas.filter((area) => area.id === focusArea) : areas} focusId={focusArea} />}
          {overlays.route && !closeUp && <PlayedRoute director={director} shot={at} />}
          {at.view.wide && <TrafficLayer scene={scene} view={at.view} clock={clock} density={controls.traffic ?? scenario.traffic} />}
          {sensors && !closeUp && !roadLevel && <SensorLayer scene={scene} view={at.view} scale={at.scale} areas={areas} />}
          {network && at.view.wide && <ConnectivityLayer scene={scene} view={at.view} scale={at.scale} areas={areas} />}
          {overlays.sensors && closeUp && <DetectionLayer scene={scene} view={at.view} scale={at.scale} state={detection ?? 'free'} sending={(current.flow === 2 || controls.showData) && detection !== 'offline'} />}
        </>
      )}
      markers={(at) => (
        <>
          {overlays.labels && !closeUp && !roadLevel && <LandmarkLabels shot={at} scene={scene} destinations={destinations} selectedId={landmarkId ?? scenario.destinationId} only />}
          {overlays.availability && !closeUp && !roadLevel && <AreaMarkers shot={at} scene={scene} areas={focusArea ? areas.filter((area) => area.id === focusArea) : areas.filter((area) => area.kind !== 'motorcycle')} selectedId={current.areaId} />}
          {network && at.view.wide && <HubMarker shot={at} at={HUB} icon={current.flow === 3 ? <CloudCog size={18} /> : <Wifi size={18} strokeWidth={2.6} />} label={current.flow === 3 ? 'Cloud processing' : 'Network hub'} />}
          {overlays.sensors && closeUp && <SensorNote shot={at} at={scene.closeUp.focusSensor} offline={detection === 'offline'}>{detection === 'offline' ? 'No signal' : detection === 'occupied' ? 'Vehicle detected' : 'Bay is free'}</SensorNote>}
          {overlays.sensors && closeUp && current.flow === 2 && <GatewayNote shot={at} />}
        </>
      )}
    />
  )
}

/** What a wide scene is about: the destination, its area and the drive between them. The picture comes closer when they lie close together. */
function subjectOf(view: Viewpoint, { scenario, scene: current }: Director): { focus: ScenePoint; zoom: number } | null {
  const area = current.areaId && scene.areas[current.areaId]
  if (!area) return null
  const first = scenario.areaId !== current.areaId && scenario.alternativeId === current.areaId ? [scene.areas[scenario.areaId]!.centre] : []
  const line = current.route?.kind === 'driving' ? scene.driving[routeKey(current.route)] ?? [] : []
  const points = [area.centre, scene.landmarks[scenario.destinationId]!, ...first, ...line]
  const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])]
  const shown = points.map((p) => project(view, p)).filter((p) => p !== null)
  const span = Math.max(...shown.map((p) => p.x)) - Math.min(...shown.map((p) => p.x))
  return { focus: [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2], zoom: Math.min(1.7, Math.max(1, (view.width * 0.22) / Math.max(1, span))) }
}

function GatewayNote({ shot }: { shot: Shot }) {
  // The gateway stands outside this still, so the note sits where the signal leaves it.
  const [sensor, gateway] = [scene.closeUp.focusSensor, scene.closeUp.gateway]
  const from = project(shot.view, [0, 1, 2].map((i) => sensor[i]! + (gateway[i]! - sensor[i]!) * 0.22 + (i === 2 ? 0.35 : 0)) as unknown as ScenePoint)
  return from && <MapAnchor point={from} front><span className="ps-panel ps-pop absolute flex h-10 -translate-1/2 items-center rounded-full px-4 text-sm font-bold whitespace-nowrap">To the gateway</span></MapAnchor>
}

/** The blue car in the follow still, 560 m into the drive to Faculty zone A. */
const toFaculty = pathCursor(scene.driving['demo-faculty-a']!)
const FOLLOWED_CAR: ScenePoint = toFaculty.at((toFaculty.length * 560) / driveOf('demo-faculty-a')!.metres).point

/** Two copies of the same view, so the two trips can be watched side by side. */
function CompareViewport({ director, areas, clock, insets, dusk, markerSize }: DirectorViewportProps) {
  const { scenario } = director
  const controls = useShowcaseStore((state) => state.controls)
  const camera = useShowcaseStore((state) => state.camera)
  const overlays = useShowcaseStore((state) => state.overlays)
  const view = shotView(camera.shot?.preset === 'aerial' ? camera.shot : { preset: 'isometric' }, scenario, false, 0)
  const cars = areas.filter((area) => [...searchStops, scenario.areaId].includes(area.id))
  const [west, east] = [scene.start, scene.areas['demo-kk10']!.centre]
  const centre: ScenePoint = [(west[0] + east[0]) / 2, (west[1] + east[1]) / 2]
  return (
    <div className="absolute inset-0 flex bg-white">
      {(['searching', 'guided'] as const).map((kind, i) => (
        <section key={kind} aria-label={kind === 'searching' ? 'Conventional search' : 'With ParkSync'} className={`relative flex-1 overflow-hidden ${i ? 'border-l-4 border-white' : ''}`}>
          <CampusViewport
            view={view}
            focus={centre}
            zoom={(view.id === 'isometric' ? 1 : 1.14) * camera.zoom}
            insets={{ top: insets.top + 40, bottom: insets.bottom + 120, left: i ? 0 : insets.left, right: i ? insets.right : 0 }}
            dusk={dusk}
            markerSize={markerSize}
            interactive={false}
            ground={(at) => (
              <>
                <TrafficLayer scene={scene} view={at.view} clock={clock} density={(controls.traffic ?? scenario.traffic) * 0.6} />
                {overlays.route && <PlayedTrip kind={kind} shot={at} />}
              </>
            )}
            markers={(at) => (
              <>
                {overlays.labels && <LandmarkLabels shot={at} scene={scene} destinations={destinations} selectedId={scenario.destinationId} only />}
                {overlays.availability && kind === 'searching' && <FoundFull shot={at} areas={cars} />}
                {overlays.availability && kind === 'guided' && <AreaMarkers shot={at} scene={scene} areas={cars} selectedId={scenario.areaId} />}
              </>
            )}
          />
          {overlays.title && <p className="absolute z-10 flex min-h-11 items-center rounded-full px-5 font-bold text-white shadow-float" style={{ top: insets.top + 8, ...(i ? { right: insets.right + 16 } : { right: 16 }), background: i ? 'var(--ps-gradient-royal)' : '#4f6083' }}>
            {kind === 'searching' ? 'Searching by eye' : 'With ParkSync'}
          </p>}
        </section>
      ))}
    </div>
  )
}
