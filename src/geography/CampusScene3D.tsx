import { memo, useCallback, useImperativeHandle, useMemo, useRef, useState, useEffect, type Ref, type RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { buildingMeshSpecs, roadMeshSpecs, parkingMeshSpecs, landmarkMarkerSpecs, greenerySpecs, groundExtent, PALETTE, UM_CENTRAL_HUB, type BuildingMeshSpec, type ParkingMeshSpec, type RoadMeshSpec } from './scene3d'
import { buildingModel, hubModel, type BuildingModel } from './architecture'
import { MAST, mastGeometry, personGeometry } from './models'
import { IotStory, LostSignal, type IotSteps } from './IotEffects'
import { RouteLine } from './RouteLine'
import { DriverNotice, Label, Traffic } from './SceneEffects'
import { SolidMesh } from './solidMesh'
import { bayView, campusView, centroid, closeView, gatewaySpot, GLIDE_REACH, parkedView, placeView, roadView, routeView, skyView, storyView, type StillView } from './sceneViews'
import { geoParking } from './geographicSelectors'
import { evenPoints, GroundMesh } from './groundShapes'
import { roadMarks } from './landscape'
import { parkedCars } from './parkedCars'
import { SKY, Daylight, MovingCar, ParkedVehicles, Planting, QualityGuard, Trees } from './SceneDetails'
import { Surroundings } from './CampusSurroundings'
import { asphaltTexture, grassTexture } from './textures'
import { seeded } from './landscape'
import { SceneGuard } from './SceneGuard'
import { VIEW_SLOPE } from './viewBearing'
import { pointInPolygon } from './validation'
import { useSimulationStore } from '../simulation/useSimulationStore'
import { buildFsktmJourney, driveFrom, JOURNEY_START, pointAt, walkFrom, type JourneyLeg } from './demoVehicle'
import { advanceDemo, DEMO_START, demoCounted, demoFinished, demoTravel } from './demoJourney'
import type { CameraHandle } from '../campus/viewport/shot'

/**
 * Interactive 3D campus scene (Sprint 1): a recognisable architectural
 * miniature over the corrected geography with hero landmarks, parking
 * environments, tropical trees and live availability labels from the
 * canonical simulation store. Decorative markings carry no sensor states.
 */

/** Walls and glass of one model, each a single draw. */
function Model({ model, selected }: { model: BuildingModel; selected: boolean }) {
  const walls = useDisposed(useMemo(() => model.walls.build(), [model]))
  const glass = useDisposed(useMemo(() => model.glass.build(), [model]))
  return (
    <>
      <mesh geometry={walls} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.9} emissive={selected ? '#7fa8ff' : '#000000'} emissiveIntensity={selected ? 0.18 : 0} />
      </mesh>
      {!model.glass.empty && (
        <mesh geometry={glass} receiveShadow><meshStandardMaterial vertexColors roughness={0.25} metalness={0.1} /></mesh>
      )}
    </>
  )
}

function Building({ spec, selected, onSelect }: { spec: BuildingMeshSpec; selected: boolean; onSelect: () => void }) {
  const model = useMemo(() => buildingModel(spec), [spec])
  return <group onClick={(e) => { e.stopPropagation(); onSelect() }}><Model model={model} selected={selected} /></group>
}

/** The UM Central bus shelters. */
function Hub({ selected, onSelect }: { selected: boolean; onSelect: () => void }) {
  const model = useMemo(() => hubModel(UM_CENTRAL_HUB), [])
  return <group onClick={(e) => { e.stopPropagation(); onSelect() }}><Model model={model} selected={selected} /></group>
}

/** Heights that keep flat layers apart, in metres. */
const LAYER = { kerb: 0.45, path: 0.55, service: 0.65, road: 0.75, lot: 0.85, marking: 0.97 }

/** Frees a geometry when it is replaced or the scene closes. React does not do this for geometry passed as a value. */
function useDisposed(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  useEffect(() => () => geometry.dispose(), [geometry])
  return geometry
}

/** Every road of one colour as a single flat mesh that vehicles can stand on. */
function Roads({ roads, colour, y }: { roads: RoadMeshSpec[]; colour: string; y: number }) {
  const geometry = useDisposed(useMemo(() => {
    const mesh = new GroundMesh()
    for (const road of roads) if (road.colour === colour) mesh.ribbon(road.path, road.width, y)
    return mesh.build()
  }, [roads, colour, y]))
  return <mesh geometry={geometry} receiveShadow><meshStandardMaterial color={colour} map={asphaltTexture()} roughness={1} /></mesh>
}

let far: THREE.Texture | null = null
/** The grass texture at the scale of the far ground, so that no edge shows between the two. */
function farGrass(): THREE.Texture {
  if (!far) { far = grassTexture().clone(); far.repeat.set(18000 / 16, 18000 / 16); far.needsUpdate = true }
  return far
}

/** The ground of the campus, in soft patches of different greens. */
function Meadow() {
  const geometry = useDisposed(useMemo(() => {
    const { centreX, centreZ, width, depth } = groundExtent()
    const [w, d] = [width + 1400, depth + 1400]
    const [nx, nz] = [Math.round(w / 24), Math.round(d / 24)]
    const plane = new THREE.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2).translate(centreX, 0.08, centreZ)
    const p = plane.getAttribute('position')
    const random = seeded(12)
    const waves = Array.from({ length: 7 }, () => ({ x: (random() - 0.5) * 0.05, z: (random() - 0.5) * 0.05, s: random() * 6 }))
    const [a, b, c] = ['#b9e4b2', '#d0efc0', '#ade0b2'].map((v) => new THREE.Color(v)) as [THREE.Color, THREE.Color, THREE.Color]
    const [colours, uv]: [number[], number[]] = [[], []]
    for (let i = 0; i < p.count; i++) {
      const [x, z] = [p.getX(i), p.getZ(i)]
      const v = waves.reduce((s, k) => s + Math.sin(x * k.x + z * k.z + k.s), 0) / 5
      const mix = a.clone().lerp(v > 0 ? b : c, Math.min(1, Math.abs(v)))
      // Fades into the plain colour of the distance at the edge.
      const edge = Math.min(1, Math.max(0, Math.max(Math.abs(x - centreX) / (w / 2), Math.abs(z - centreZ) / (d / 2)) * 5 - 4))
      mix.lerp(new THREE.Color(PALETTE.ground), edge)
      colours.push(mix.r, mix.g, mix.b)
      uv.push(x / 16, z / 16)
    }
    plane.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3))
    plane.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    return plane
  }, []))
  return <mesh geometry={geometry} receiveShadow><meshStandardMaterial vertexColors map={grassTexture()} roughness={1} /></mesh>
}

/** Pale kerbs under the roads, centre lines and crossings. */
function RoadDetails({ roads }: { roads: RoadMeshSpec[] }) {
  const kerbs = useDisposed(useMemo(() => {
    const mesh = new GroundMesh()
    for (const road of roads) if (road.width > 4) mesh.ribbon(road.path, road.width + 1.8, LAYER.kerb)
    return mesh.build()
  }, [roads]))
  const lines = useDisposed(useMemo(() => {
    const mesh = new GroundMesh()
    for (const dash of roadMarks().dashes) mesh.ribbon(dash, 0.32, LAYER.marking, false)
    return mesh.build()
  }, []))
  const bars = useDisposed(useMemo(() => {
    const mesh = new GroundMesh()
    for (const bar of roadMarks().crossings) mesh.ribbon(bar, 0.6, LAYER.marking, false)
    return mesh.build()
  }, []))
  return (
    <>
      <mesh geometry={kerbs} receiveShadow><meshStandardMaterial color={PALETTE.kerb} roughness={1} /></mesh>
      <mesh geometry={lines} receiveShadow><meshStandardMaterial color={PALETTE.marking} roughness={1} /></mesh>
      <mesh geometry={bars} receiveShadow><meshStandardMaterial color={PALETTE.crossing} roughness={1} /></mesh>
    </>
  )
}

/** Parking surface with markings and live availability label. */
function Parking({ spec, showLabel, focused, taken, mark, plain = false, onSelect }: { onSelect?: (id: string) => void; spec: ParkingMeshSpec; showLabel: boolean; focused: boolean; taken: boolean; mark?: 'offered' | 'chosen'; plain?: boolean }) {
  const area = useSimulationStore((state) => state.areas.find((a) => a.id === spec.facilityId))
  const availability = area ? { free: area.totalBays - area.occupiedBays, status: area.status } : null
  const occupied = area?.occupiedBays ?? 0
  const total = area?.totalBays ?? 0
  // The space of the guided car stays free while that car or another moving one uses it.
  const cars = useMemo(() => {
    const all = parkedCars(spec, occupied, total)
    const own = spec.spots[spec.arrivalSpot]
    if (!taken || !own) return all
    const x = own.reduce((sum, p) => sum + p.x, 0) / own.length
    const z = own.reduce((sum, p) => sum + p.z, 0) / own.length
    return all.filter((car) => Math.hypot(car.x - x, car.z - z) > 0.5)
  }, [spec, occupied, total, taken])
  const surface = useDisposed(useMemo(() => {
    return new GroundMesh().area(spec.boundary, LAYER.lot).build()
  }, [spec]))
  const drive = useDisposed(useMemo(() => new GroundMesh().ribbon(spec.access, 5, LAYER.service).build(), [spec]))
  const kerb = useDisposed(useMemo(() => new GroundMesh().ribbon(spec.access, 6.8, LAYER.kerb).build(), [spec]))
  const markings = useDisposed(useMemo(() => {
    const mesh = new GroundMesh()
    for (const [a, b, c, d] of spec.stalls) {
      mesh.ribbon([a!, d!], 0.18, LAYER.marking, false)
      mesh.ribbon([b!, c!], 0.18, LAYER.marking, false)
    }
    return mesh.build()
  }, [spec]))
  // Black and white kerb blocks around the area, open where cars drive in.
  const edging = useDisposed(useMemo(() => {
    const mesh = new SolidMesh()
    const points = evenPoints([...spec.boundary, spec.boundary[0]!], 2.4)
    points.slice(1).forEach((b, i) => {
      const a = points[i]!
      const middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }
      const l = Math.hypot(b.x - a.x, b.z - a.z)
      if (l < 0.5 || spec.access.some((p) => Math.hypot(p.x - middle.x, p.z - middle.z) < 5)) return
      mesh.box(middle, { x: (b.x - a.x) / l, z: (b.z - a.z) / l }, l, 0.7, LAYER.lot, LAYER.lot + 0.3, i % 2 ? '#ffffff' : '#56617f')
    })
    return mesh.build()
  }, [spec]))
  const centre = centroid(spec.boundary)
  const gate = useMemo(() => gatewaySpot(spec), [spec])
  return (
    <group onClick={onSelect && ((e) => { e.stopPropagation(); onSelect(spec.facilityId) })}>
      <mesh geometry={surface} receiveShadow><meshStandardMaterial color={spec.colour} map={asphaltTexture()} roughness={1} /></mesh>
      <mesh geometry={drive} receiveShadow><meshStandardMaterial color={PALETTE.serviceRoad} roughness={1} /></mesh>
      <mesh geometry={kerb} receiveShadow><meshStandardMaterial color={PALETTE.kerb} roughness={1} /></mesh>
      <mesh geometry={markings}><meshStandardMaterial color={PALETTE.bayLine} roughness={0.9} /></mesh>
      <mesh geometry={edging}><meshStandardMaterial vertexColors roughness={0.9} /></mesh>
      <ParkedVehicles cars={cars} motorcycle={spec.motorcycle} room={spec.spots.length} y={LAYER.lot} />
      <mesh geometry={mastGeometry()} position={[gate.x, 0.3, gate.z]} castShadow><meshStandardMaterial vertexColors roughness={0.5} /></mesh>
      {!plain && availability?.status === 'unverified' && <LostSignal outline={spec.boundary} />}
      {showLabel && availability && (
        <Label position={[centre.x, 9, centre.z]}>
          <div data-facility={spec.facilityId} style={{ background: mark === 'chosen' ? '#2e6fce' : 'rgba(255,255,255,0.96)', borderRadius: 14, padding: focused || mark ? '6px 16px' : '4px 12px', font: `800 ${focused || mark ? 18 : 13}px Inter, sans-serif`, color: mark === 'chosen' ? '#ffffff' : availability.status === 'unverified' ? '#6b45b8' : availability.free === 0 ? '#c42a53' : '#22345c', boxShadow: '0 3px 10px rgba(34,52,92,0.28)', whiteSpace: 'nowrap', border: focused || mark ? '2px solid #2e6fce' : 'none' }}>
            {mark && `${area!.name}: `}{availability.status === 'unverified' ? 'Not verified' : availability.free === 0 ? 'Full' : `${availability.free} free`}
          </div>
        </Label>
      )}
    </group>
  )
}

/** What the scene needs to draw a journey. The caller decides where the traveller is. */
export interface TravelState {
  /** Lines on the ground. Finished legs stay out, so only the current way shows. */
  readonly route: { leg: JourneyLeg; share: number; kind: 'driving' | 'walking' } | null
  /** The guided car, driving or parked. */
  readonly car: { x: number; z: number; heading: number } | null
  readonly walker: { x: number; z: number; heading: number } | null
  /** Another driver's car. */
  readonly visitor: { x: number; z: number; heading: number } | null
  /** Whether the camera follows the traveller, or shows the place in focus. */
  readonly follow: boolean
  /** Facility that the campus page looks at while the car is parked there. */
  readonly watchId?: string | null
  /** Facility whose sensor is reporting now. */
  readonly sensingId: string | null
  /** The detected vehicle, and seconds since its detection. Without it the effect starts at the area. */
  readonly sensed?: { at: { x: number; z: number } | null; since: number; steps: IotSteps } | null
  /** Seconds since the driver was told about a change, while that shows. */
  readonly noticeFor?: number | null
  /** The other area that the driver has chosen. */
  readonly choiceId?: string | null
}

/** The demonstration on the campus page. It runs on its own clock and parks exactly once. */
function useDemoJourney(enabled: boolean): TravelState | null {
  const journey = useMemo(() => (enabled ? buildFsktmJourney() : null), [enabled])
  const [progress, setProgress] = useState(DEMO_START)
  const arrivedRef = useRef(false)
  useEffect(() => {
    if (!journey) return
    let raf = 0
    let last = performance.now()
    let at = DEMO_START
    const step = (now: number) => {
      at = advanceDemo(journey, at, Math.min(0.1, (now - last) / 1000))
      last = now
      setProgress(at)
      if (!demoFinished(journey, at)) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    // Stopping clears everything, so the next run starts without leftovers.
    return () => { cancelAnimationFrame(raf); setProgress(DEMO_START) }
  }, [journey])
  const counted = !!journey && demoCounted(progress)
  useEffect(() => {
    if (!journey || !counted || arrivedRef.current) return
    arrivedRef.current = true
    const sim = useSimulationStore.getState()
    const freeBay = Object.values(sim.state.bays ?? {}).find((b) => b.areaId === journey.facilityId && b.selectable && !b.hasVehicle)
    sim.applyEvent({
      requestId: 'guided-journey-arrival-fsktm',
      type: 'arrival',
      timestamp: sim.clock.millis,
      areaId: journey.facilityId,
      bayId: freeBay?.id,
      vehicleType: 'car',
      source: 'system',
    })
  }, [counted, journey])
  return journey && demoTravel(journey, progress)
}

/** Drawn larger than life on the road, so the guided car stays readable. It takes its real size where it parks. */
function guidedScale(route: TravelState['route']): number {
  if (route?.kind !== 'driving') return 1
  const left = (1 - route.share) * route.leg.lengthM
  return 1 + 0.28 * Math.min(1, Math.max(0, (left - 15) / 60))
}

/** Landmark selection ring + label. */
function LandmarkMarker({ spec, selected, onSelect }: { spec: { id: string; shortName: string; world: { x: number; y: number; z: number }; priority: string }; selected: boolean; onSelect: (id: string) => void }) {
  return (
    <group position={[spec.world.x, 0, spec.world.z]} onClick={(e) => { e.stopPropagation(); onSelect(spec.id) }}>
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={spec.priority === 'primary' ? [10, 10, 0.8, 26] : [7, 7, 0.8, 20]} />
        <meshStandardMaterial color={selected ? '#5f83c9' : '#ffffff'} roughness={0.8} transparent opacity={selected ? 0.85 : 0.35} />
      </mesh>
      <Label position={[0, 12, 0]}>
        <div style={{ font: '900 16px Manrope, sans-serif', color: selected ? '#12234a' : '#2e4470', textShadow: '0 1px 4px rgba(255,255,255,0.95)', whiteSpace: 'nowrap', cursor: 'pointer' }}>
          {spec.shortName}
        </div>
      </Label>
    </group>
  )
}

/** Camera position for a still view. */
function stillCamera({ look, distance, bearing, lift = 0 }: StillView, viewMode: 'angled' | 'top') {
  const angle = (bearing * Math.PI) / 180
  const flat = distance * 0.78
  const at = new THREE.Vector3(look.x, lift, look.z)
  const offset = viewMode === 'top' ? new THREE.Vector3(0, distance, 0.001) : new THREE.Vector3(Math.cos(angle) * flat, flat * VIEW_SLOPE, Math.sin(angle) * flat)
  return { look: at, position: at.clone().add(offset) }
}

/** Metres from the camera to the point it looks at, and how much one press of a zoom button changes it. */
const [NEAREST, FARTHEST, ZOOM_STEP] = [40, 3200, 1.45]

/** One camera for the whole scene: it follows the car or the walker, and glides between still views. */
function SceneCamera({ view, viewMode, travel, handle }: { view: StillView; viewMode: 'angled' | 'top'; travel: RefObject<TravelState | null>; handle?: Ref<CameraHandle> }) {
  const controls = useRef<React.ComponentRef<typeof OrbitControls>>(null)
  const { camera } = useThree()
  /** Still view being approached. Cleared on arrival, or when the user takes over. */
  const goal = useRef<ReturnType<typeof stillCamera> | null>(null)
  const started = useRef(false)
  const following = useRef(false)
  const watching = useRef<string | null>(null)
  const still = useMemo(() => stillCamera(view, viewMode), [view, viewMode])
  useEffect(() => { goal.current = still }, [still])
  useImperativeHandle(handle, () => {
    const zoom = (factor: number) => {
      const orbit = controls.current
      if (!orbit) return
      // Pressing again while it still glides goes on from where it was heading.
      const look = goal.current?.look ?? orbit.target.clone()
      const arm = (goal.current?.position ?? camera.position).clone().sub(look)
      goal.current = { look, position: arm.setLength(Math.min(FARTHEST, Math.max(NEAREST, arm.length() * factor))).add(look) }
    }
    return { zoomIn: () => zoom(1 / ZOOM_STEP), zoomOut: () => zoom(ZOOM_STEP), refit: () => { goal.current = still } }
  }, [camera, still])
  useFrame((_, delta) => {
    const orbit = controls.current
    if (!orbit) return
    const route = travel.current?.route
    const follow = route && travel.current?.follow && route.share > 0 && route.share < 1
    if (follow) {
      // The direction is taken over a stretch of road, so bends turn the camera gently.
      const span = Math.min(0.5, 35 / route.leg.lengthM)
      const at = pointAt(route.leg.path, route.share)
      const back = pointAt(route.leg.path, Math.max(0, route.share - span))
      const ahead = pointAt(route.leg.path, Math.min(1, route.share + span))
      const length = Math.hypot(ahead.x - back.x, ahead.z - back.z) || 1
      const dx = (ahead.x - back.x) / length
      const dz = (ahead.z - back.z) / length
      // Closer behind a walker than behind a car.
      const [behind, height] = route.kind === 'driving' ? [62, 36] : [44, 26]
      const position = new THREE.Vector3(at.x - dx * behind, height, at.z - dz * behind)
      const look = new THREE.Vector3(at.x + dx * 10, 2, at.z + dz * 10)
      // A seek can move the car across the campus. Cut there rather than fly.
      const ease = !following.current || camera.position.distanceTo(position) > 250 ? 1 : 1 - Math.exp(-delta * 9)
      camera.position.lerp(position, ease)
      orbit.target.lerp(look, ease)
      following.current = true
    } else {
      const watch = travel.current?.watchId ?? null
      if (following.current || watch !== watching.current) goal.current = (watch && stillCamera(parkedView(watch) ?? view, 'angled')) || still
      following.current = false
      watching.current = watch
      if (goal.current) {
        const ease = started.current ? 1 - Math.exp(-delta * 3.2) : 1
        camera.position.lerp(goal.current.position, ease)
        orbit.target.lerp(goal.current.look, ease)
        if (camera.position.distanceTo(goal.current.position) < 0.5) goal.current = null
      }
    }
    started.current = true
    orbit.update()
  })
  return (
    <OrbitControls ref={controls} enableDamping dampingFactor={0.08} maxPolarAngle={Math.PI / 2.05} minDistance={NEAREST} maxDistance={FARTHEST} makeDefault onStart={() => { goal.current = null }} />
  )
}

export interface CameraPose { position: [number, number, number]; look: [number, number, number] }

const GLIDE_SECONDS = 1.7

/**
 * The camera of Director Mode. The scenario gives its place at every moment.
 * When playback enters a new scene close by, the picture glides there. A seek
 * goes straight to the scene's own picture. While paused, the user may look around.
 */
function ScriptedCamera({ pose, time }: { pose: CameraPose; time: number }) {
  const controls = useRef<React.ComponentRef<typeof OrbitControls>>(null)
  const { camera } = useThree()
  const last = useRef<{ pose: CameraPose; time: number } | null>(null)
  const glide = useRef<{ start: number; position: THREE.Vector3; look: THREE.Vector3 } | null>(null)
  useFrame(() => {
    const orbit = controls.current
    if (!orbit || last.current?.pose === pose) return
    const position = new THREE.Vector3(...pose.position)
    const look = new THREE.Vector3(...pose.look)
    const before = last.current
    const played = before ? time - before.time : -1
    if (played < 0 || played > 1) glide.current = null
    else if (before) {
      const jump = Math.hypot(before.pose.look[0] - pose.look[0], before.pose.look[2] - pose.look[2])
      const swing = position.distanceTo(new THREE.Vector3(...before.pose.position))
      // Ordinary moves stay far below this between two frames.
      if (swing > 12 + played * 90) glide.current = jump > GLIDE_REACH ? null : { start: time, position: camera.position.clone().sub(position), look: orbit.target.clone().sub(look) }
    }
    last.current = { pose, time }
    if (glide.current) {
      const t = Math.min(1, (time - glide.current.start) / GLIDE_SECONDS)
      const left = 1 - t * t * t * (t * (t * 6 - 15) + 10)
      position.addScaledVector(glide.current.position, left)
      look.addScaledVector(glide.current.look, left)
      if (t >= 1) glide.current = null
    }
    camera.position.copy(position)
    orbit.target.copy(look)
    orbit.update()
  })
  return <OrbitControls ref={controls} enableDamping={false} maxPolarAngle={Math.PI / 2.05} minDistance={20} maxDistance={3200} makeDefault />
}

/** Everything that does not move. Kept apart, so a moving car does not redraw it. */
export const StaticCampus = memo(function StaticCampus({ focusLandmark, taken, marks, quiet, selected, onSelect, onPark, plain = false, treeShare = 1 }: { onPark?: (id: string) => void; /** For rendered pictures: no discs, rings or labels, which the interface draws itself. */ plain?: boolean; /** Part of the trees to draw. */ treeShare?: number; focusLandmark: string | null; taken: string; /** Offered and chosen areas, and during a detection the only area with a label. */ marks: string; quiet: string | null; selected: string | null; onSelect: (id: string) => void }) {
  const buildings = useMemo(() => buildingMeshSpecs(), [])
  const roads = useMemo(() => roadMeshSpecs(), [])
  const parkings = useMemo(() => parkingMeshSpecs(), [])
  const markers = useMemo(() => landmarkMarkerSpecs(), [])
  const greenery = useMemo(() => greenerySpecs(), [])
  const extent = useMemo(() => groundExtent(), [])
  return (
    <>
      {/* Reaches into the haze, so the campus has no visible edge. */}
      <mesh position={[extent.centreX, 0, extent.centreZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[9000, 48]} />
        <meshStandardMaterial color={PALETTE.ground} map={farGrass()} roughness={1} />
      </mesh>
      <Meadow />
      <Surroundings />

      {greenery.map((patch, i) => (
        <mesh key={i} position={[patch.x, 0.25, patch.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[patch.r, 24]} />
          <meshStandardMaterial color={PALETTE.grass} roughness={1} />
        </mesh>
      ))}

      <RoadDetails roads={roads} />
      <Roads roads={roads} colour={PALETTE.path} y={LAYER.path} />
      <Roads roads={roads} colour={PALETTE.serviceRoad} y={LAYER.service} />
      <Roads roads={roads} colour={PALETTE.road} y={LAYER.road} />

      {markers.map((marker) => marker.siteBoundary && (
        <mesh key={'site-' + marker.id} position={[0, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <shapeGeometry args={[new THREE.Shape(marker.siteBoundary.map((p) => new THREE.Vector2(p.x, -p.z)))]} />
          <meshStandardMaterial color={PALETTE.site} roughness={1} />
        </mesh>
      ))}

      {parkings.map((spec) => (
        <Parking key={spec.key} spec={spec} onSelect={onPark} plain={plain} showLabel={!plain && (!quiet || quiet === spec.facilityId)} mark={marks.split(' ').includes(`${spec.facilityId}:chosen`) ? 'chosen' : marks.split(' ').includes(`${spec.facilityId}:offered`) ? 'offered' : undefined} taken={taken.split(' ').includes(spec.facilityId)} focused={focusLandmark !== null && geoParking.find((p) => p.id === spec.facilityId)?.landmark === focusLandmark} />
      ))}

      <Trees share={treeShare} />
      <Planting />

      {buildings.map((spec) => (
        <Building key={spec.key} spec={spec} selected={selected === spec.landmarkId} onSelect={() => onSelect(spec.landmarkId)} />
      ))}

      <Hub selected={selected === 'umcentral'} onSelect={() => onSelect('umcentral')} />

      {!plain && markers.map((marker) => (
        <LandmarkMarker key={marker.id} spec={marker} selected={selected === marker.id} onSelect={onSelect} />
      ))}
    </>
  )
})

export interface CampusScene3DProps {
  focusLandmark: string | null
  /** Parking facility to focus. */
  focusParkingId?: string | null
  viewMode: 'angled' | 'top'
  /** Run the scripted guided-vehicle journey of the campus page. */
  demoJourney?: boolean
  onLandmarkSelect?: (id: string) => void
  onParkingSelect?: (id: string) => void
  /** What the campus page shows besides one place. */
  look?: 'bay' | 'street' | 'aerial' | null
  /** Draws the illustrative drive to an area and the walk from there. */
  guide?: { areaId: string; landmarkId: string } | null
  /** Zoom and recentre buttons of the campus page. */
  controls?: Ref<CameraHandle>
  /**
   * Director Mode: the scenario playhead owns the journey and the effects.
   * Occupancy comes from the canonical replay; this scene only draws.
   */
  cinematic?: CinematicDrive | null
  /** Director Mode: the camera at this playhead position. */
  pose?: CameraPose | null
}

export interface CinematicDrive extends TravelState {
  /** Playhead in seconds. */
  readonly time: number
}

/** The story of Director Mode: the area that fills, and the ones offered instead. */
const FULL_AREA = 'demo-faculty-a'
const OFFERED = ['demo-kk10', 'demo-um-central']

/** What the information flow needs, placed so that the camera of this area sees all of it. */
function useFlow(travel: TravelState | null) {
  const id = travel?.sensed ? travel.sensingId : null
  const area = useSimulationStore((state) => state.areas.find((a) => a.id === id))
  const fixed = useMemo(() => {
    const spec = id ? parkingMeshSpecs().find((p) => p.facilityId === id) : undefined
    const view = id ? bayView(id) : null
    if (!spec || !view) return null
    const angle = (view.bearing * Math.PI) / 180
    const [away, right] = [{ x: -Math.cos(angle), z: -Math.sin(angle) }, { x: Math.sin(angle), z: -Math.cos(angle) }]
    const gate = gatewaySpot(spec)
    const at = view.look
    // Behind the car park, or right above it where a building stands close.
    const behind = [24, 14, 5].find((d) => !buildingMeshSpecs().some((b) => pointInPolygon({ x: at.x + away.x * d, y: at.z + away.z * d }, b.polygon.map((p) => ({ x: p.x, y: p.z }))))) ?? 0
    return {
      gateway: [gate.x, MAST, gate.z] as [number, number, number],
      cloud: [at.x + away.x * behind - right.x * 2, 25, at.z + away.z * behind - right.z * 2] as [number, number, number],
      app: [at.x + right.x * 62 - away.x * 8, 24, at.z + right.z * 62 - away.z * 8] as [number, number, number],
      outline: spec.boundary, scale: 1,
    }
  }, [id])
  // The vehicle stands still while it is detected, so its place is taken once.
  const [x, z] = [travel?.sensed?.at?.x, travel?.sensed?.at?.z]
  const vehicle = useMemo<[number, number, number] | null>(() => (x === undefined || z === undefined ? null : [x, 1.7, z]), [x, z])
  if (!fixed || !vehicle || !travel?.sensed || !area) return null
  return { ...fixed, vehicle, since: travel.sensed.since, steps: travel.sensed.steps, free: area.totalBays - area.occupiedBays, name: area.name }
}

/** The scene root: lazily loaded by the campus page and Director Mode. */
export default function CampusScene3D({ focusLandmark, focusParkingId, viewMode, demoJourney = false, onLandmarkSelect, onParkingSelect, look = null, guide = null, controls, cinematic, pose }: CampusScene3DProps) {
  const parkings = useMemo(() => parkingMeshSpecs(), [])
  const [selectedLandmark, setSelectedLandmark] = useState<string | null>(null)
  const isCinematic = !!cinematic
  const [guideArea, guidePlace] = [guide?.areaId, guide?.landmarkId]
  const legs = useMemo(() => {
    if (!guideArea || !guidePlace) return null
    const [drive, walk] = [driveFrom(JOURNEY_START, guideArea), walkFrom(guideArea, guidePlace)]
    return { drive, walk, view: drive && routeView([...drive.path, ...(walk?.path ?? [])]) }
  }, [guideArea, guidePlace])
  const view = useMemo<StillView>(() => legs?.view || (look === 'street' && roadView()) || (look === 'aerial' && skyView()) || (look === 'bay' && focusParkingId && closeView(focusParkingId)) || (focusParkingId && placeView(focusParkingId)) || (focusLandmark && placeView(focusLandmark)) || (isCinematic ? storyView() : campusView()), [legs, look, focusParkingId, focusLandmark, isCinematic])

  const demo = useDemoJourney(demoJourney && !cinematic)
  const travel = cinematic ?? demo
  const travelRef = useRef<TravelState | null>(travel)
  useEffect(() => { travelRef.current = travel })

  // Always the latest callback, without redrawing the campus when it changes.
  const selectRef = useRef(onLandmarkSelect)
  useEffect(() => { selectRef.current = onLandmarkSelect })
  const select = useMemo(() => (id: string) => { setSelectedLandmark(id); selectRef.current?.(id) }, [])
  const parkRef = useRef(onParkingSelect)
  useEffect(() => { parkRef.current = onParkingSelect })
  const park = useMemo(() => (id: string) => parkRef.current?.(id), [])

  // Areas whose arrival space is in use by a car that is drawn on its own.
  const taken = travel ? parkings.filter((p) => [travel.car, travel.visitor].some((car) => car && pointInPolygon({ x: car.x, y: car.z }, p.boundary.map((q) => ({ x: q.x, y: q.z }))))).map((p) => p.facilityId).join(' ') : ''
  const time = cinematic ? cinematic.time : null
  const flow = useFlow(travel)
  // Areas offered to the driver, and the one they pick.
  const marks = travel?.noticeFor != null ? OFFERED.map((id) => `${id}:${travel.choiceId === id ? 'chosen' : 'offered'}`).join(' ') : ''
  const areaName = useSimulationStore((state) => state.areas.find((a) => a.id === FULL_AREA)?.name ?? '')
  const chosenName = useSimulationStore((state) => state.areas.find((a) => a.id === travel?.choiceId)?.name ?? null)
  const [sharp, setSharp] = useState(true)
  const onSlow = useCallback(() => setSharp(false), [])
  const start = useMemo(() => stillCamera(view, viewMode).position.toArray(), []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <SceneGuard>
      <Canvas shadows="percentage" dpr={sharp ? [1, 1.75] : 1} gl={{ antialias: true }} onCreated={({ gl }) => { gl.toneMapping = THREE.NeutralToneMapping }} camera={{ fov: 40, near: 3, far: 9000, position: pose?.position ?? start }} style={{ width: '100%', height: '100%', background: SKY }}>
        <Daylight />

        <StaticCampus focusLandmark={focusLandmark} taken={taken} marks={marks} quiet={flow ? (flow.since >= flow.steps.counted && flow.since < flow.steps.counted + 4.6 ? 'all' : travel!.sensingId) : null} selected={selectedLandmark} onSelect={select} onPark={cinematic ? undefined : park} />

        <Traffic time={time} y={LAYER.road} />
        {flow && <IotStory {...flow} />}
        {travel?.car && travel.noticeFor != null && <DriverNotice car={[travel.car.x, 1.7, travel.car.z]} since={travel.noticeFor} full={areaName} chosen={chosenName} />}

        {!travel && legs?.drive && <RouteLine leg={legs.drive} kind="driving" share={0} time={null} afar />}
        {!travel && legs?.walk && <RouteLine leg={legs.walk} kind="walking" share={0} time={null} afar />}
        {travel?.route && travel.follow && <RouteLine leg={travel.route.leg} kind={travel.route.kind} share={travel.route.share} time={time} />}
        {travel?.car && <MovingCar x={travel.car.x} y={LAYER.lot} z={travel.car.z} heading={travel.car.heading} colour='#2f6fe0' scale={guidedScale(travel.route)} />}
        {travel?.visitor && <MovingCar x={travel.visitor.x} y={LAYER.lot} z={travel.visitor.z} heading={travel.visitor.heading} colour='#ffffff' scale={1} />}
        {travel?.walker && (
          <mesh geometry={personGeometry(Math.floor((travel.route?.share ?? 0) * (travel.route?.leg.lengthM ?? 0) / 5) % 2 === 1)} position={[travel.walker.x, LAYER.lot, travel.walker.z]} rotation={[0, (-travel.walker.heading * Math.PI) / 180, 0]} scale={2} castShadow>
            <meshStandardMaterial vertexColors roughness={0.8} />
          </mesh>
        )}

        <QualityGuard onSlow={onSlow} />
        {pose ? <ScriptedCamera pose={pose} time={time ?? 0} /> : <SceneCamera view={view} viewMode={viewMode} travel={travelRef} handle={controls} />}
      </Canvas>
      {/* The licence of the map outlines asks for this credit. */}
      {cinematic && <p className="pointer-events-none absolute bottom-1 right-2 z-10 text-[11px] font-semibold leading-none text-navy/75">Map outlines © OpenStreetMap contributors, Overture Maps</p>}
    </SceneGuard>
  )
}
