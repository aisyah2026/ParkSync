import { memo, useMemo, useRef, useState, useEffect, type ReactNode, type RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Html } from '@react-three/drei'
import * as THREE from 'three'
import { buildingMeshSpecs, roadMeshSpecs, parkingMeshSpecs, landmarkMarkerSpecs, lakeSpec, greenerySpecs, groundExtent, PALETTE, UM_CENTRAL_HUB, type BuildingMeshSpec, type ParkingMeshSpec, type RoadMeshSpec } from './scene3d'
import { buildingModel, hubModel, type BuildingModel } from './architecture'
import { geoParking } from './geographicSelectors'
import { evenPoints, GroundMesh, type GroundPoint } from './groundShapes'
import { roadMarks } from './landscape'
import { parkedCars } from './parkedCars'
import { SKY, Daylight, MovingCar, ParkedVehicles, Trees } from './SceneDetails'
import { SceneGuard } from './SceneGuard'
import { clearBearing, DEFAULT_BEARING, VIEW_SLOPE } from './viewBearing'
import { pointInPolygon } from './validation'
import { useSimulationStore } from '../simulation/useSimulationStore'
import { buildFsktmJourney, pointAt, type JourneyLeg } from './demoVehicle'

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
const LAYER = { kerb: 0.45, path: 0.55, service: 0.65, road: 0.75, lot: 0.85, marking: 0.97, route: 1.15 }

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
  return <mesh geometry={geometry} receiveShadow><meshStandardMaterial color={colour} roughness={1} /></mesh>
}

/**
 * Text that stays upright on screen. It waits until the canvas is connected:
 * mounting earlier makes the library recreate every label, and one could stay empty.
 */
function Label({ position, children }: { position: [number, number, number]; children: ReactNode }) {
  const connected = useThree((state) => state.events.connected)
  return connected ? <Html position={position} center zIndexRange={[14, 0]}>{children}</Html> : null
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
    const { dashes, crossings } = roadMarks()
    for (const dash of dashes) mesh.ribbon(dash, 0.32, LAYER.marking, false)
    for (const bar of crossings) mesh.ribbon(bar, 0.6, LAYER.marking, false)
    return mesh.build()
  }, []))
  return (
    <>
      <mesh geometry={kerbs} receiveShadow><meshStandardMaterial color={PALETTE.kerb} roughness={1} /></mesh>
      <mesh geometry={lines} receiveShadow><meshStandardMaterial color={PALETTE.marking} roughness={1} /></mesh>
    </>
  )
}

/** Parking surface with markings and live availability label. */
function Parking({ spec, showLabel, focused, taken }: { spec: ParkingMeshSpec; showLabel: boolean; focused: boolean; taken: boolean }) {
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
    const edge = [...spec.boundary, spec.boundary[0]!]
    mesh.ribbon(edge, 1, LAYER.marking - 0.04)
    for (const [a, b, c, d] of spec.stalls) {
      mesh.ribbon([a!, d!], 0.18, LAYER.marking, false)
      mesh.ribbon([b!, c!], 0.18, LAYER.marking, false)
    }
    return mesh.build()
  }, [spec]))
  const centre = centroid(spec.boundary)
  return (
    <group>
      <mesh geometry={surface} receiveShadow><meshStandardMaterial color={spec.colour} roughness={1} /></mesh>
      <mesh geometry={drive} receiveShadow><meshStandardMaterial color={PALETTE.serviceRoad} roughness={1} /></mesh>
      <mesh geometry={kerb} receiveShadow><meshStandardMaterial color={PALETTE.kerb} roughness={1} /></mesh>
      <mesh geometry={markings}><meshStandardMaterial color={PALETTE.marking} roughness={0.9} /></mesh>
      <ParkedVehicles cars={cars} motorcycle={spec.motorcycle} room={spec.spots.length} y={LAYER.lot} />
      {showLabel && availability && (
        <Label position={[centre.x, 9, centre.z]}>
          <div data-facility={spec.facilityId} style={{ background: 'rgba(255,255,255,0.96)', borderRadius: 14, padding: focused ? '6px 16px' : '4px 12px', font: `800 ${focused ? 18 : 13}px Inter, sans-serif`, color: '#22345c', boxShadow: '0 3px 10px rgba(34,52,92,0.28)', whiteSpace: 'nowrap', border: focused ? '2px solid #2e6fce' : 'none' }}>
            {availability.status === 'unverified' ? 'Not verified' : availability.free === 0 ? 'Full' : `${availability.free} free`}
          </div>
        </Label>
      )}
    </group>
  )
}

function centroid(polygon: { x: number; z: number }[]): { x: number; z: number } {
  const xs = polygon.map((p) => p.x)
  const zs = polygon.map((p) => p.z)
  return { x: xs.reduce((a, b) => a + b) / xs.length, z: zs.reduce((a, b) => a + b) / zs.length }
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
  /** Facility whose sensor is reporting now. */
  readonly sensingId: string | null
}

const PRESENTATION_SPEED = 90 // metres a second, a compressed demonstration pace

/** The demonstration on the campus page. It runs on its own clock and parks exactly once. */
function useDemoJourney(enabled: boolean): TravelState | null {
  const journey = useMemo(() => (enabled ? buildFsktmJourney() : null), [enabled])
  const [metres, setMetres] = useState(0)
  const arrivedRef = useRef(false)
  const driveEnd = journey?.drive.lengthM ?? 0
  const total = driveEnd + (journey?.walk.lengthM ?? 0)
  useEffect(() => {
    if (!enabled || !journey) return
    let raf = 0
    let last = performance.now()
    let at = 0
    const step = (now: number) => {
      const seconds = Math.min(0.1, (now - last) / 1000)
      last = now
      at = Math.min(total, at + seconds * (at < driveEnd ? PRESENTATION_SPEED : 12))
      setMetres(at)
      if (at < total) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [enabled, journey, driveEnd, total])
  const arrived = !!journey && metres >= driveEnd
  useEffect(() => {
    if (!journey || !arrived || arrivedRef.current) return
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
  }, [arrived, journey])
  if (!journey) return null
  const drive = Math.min(1, metres / Math.max(1, driveEnd))
  const walk = Math.max(0, (metres - driveEnd) / Math.max(1, journey.walk.lengthM))
  return {
    route: arrived ? { leg: journey.walk, share: walk, kind: 'walking' } : { leg: journey.drive, share: drive, kind: 'driving' },
    car: pointAt(journey.drive.path, drive),
    walker: arrived ? pointAt(journey.walk.path, walk) : null,
    visitor: null,
    follow: true,
    sensingId: arrived && walk < 1 ? journey.facilityId : null,
  }
}

/** Drawn larger than life on the road, so the guided car stays readable. It takes its real size where it parks. */
function guidedScale(route: TravelState['route']): number {
  if (route?.kind !== 'driving') return 1
  const left = (1 - route.share) * route.leg.lengthM
  return 1 + 0.6 * Math.min(1, Math.max(0, (left - 15) / 60))
}

/** The way ahead in full colour, and the part already travelled as a pale line. Built once for each leg. */
function NavigationRoute({ path, colour, share, width }: { path: GroundPoint[]; colour: string; share: number; width: number }) {
  const points = useMemo(() => evenPoints(path, 3), [path])
  const whole = useDisposed(useMemo(() => new GroundMesh().ribbon(points, width, LAYER.route, false).build(), [points, width]))
  const ahead = useDisposed(useMemo(() => new GroundMesh().ribbon(points, width, LAYER.route + 0.12, false).build(), [points, width]))
  useEffect(() => {
    const pieces = points.length - 1
    const passed = Math.round(pieces * Math.min(1, Math.max(0, share)))
    ahead.setDrawRange(passed * 6, (pieces - passed) * 6)
  }, [ahead, points, share])
  return (
    <>
      <mesh geometry={whole}><meshBasicMaterial color={colour} transparent opacity={0.35} /></mesh>
      <mesh geometry={ahead}><meshBasicMaterial color={colour} /></mesh>
    </>
  )
}

/** Landmark selection ring + label. */
function LandmarkMarker({ spec, selected, onSelect }: { spec: { id: string; shortName: string; world: { x: number; y: number; z: number }; priority: string }; selected: boolean; onSelect: (id: string) => void }) {
  return (
    <group position={[spec.world.x, 0, spec.world.z]} onClick={(e) => { e.stopPropagation(); onSelect(spec.id) }}>
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={spec.priority === 'primary' ? [10, 10, 0.8, 26] : [7, 7, 0.8, 20]} />
        <meshStandardMaterial color={selected ? '#5f83c9' : '#c3cfdf'} roughness={0.8} transparent opacity={0.85} />
      </mesh>
      <Label position={[0, 12, 0]}>
        <div style={{ font: '900 16px Manrope, sans-serif', color: selected ? '#12234a' : '#2e4470', textShadow: '0 1px 4px rgba(255,255,255,0.95)', whiteSpace: 'nowrap', cursor: 'pointer' }}>
          {spec.shortName}
        </div>
      </Label>
    </group>
  )
}

/** 0 to 1, repeating. Follows the playhead in Director Mode, so pausing stops it, and the scene clock elsewhere. */
function usePhase(seconds: number, time: number | null, draw: (phase: number) => void) {
  useFrame(({ clock }) => draw(((time ?? clock.elapsedTime) / seconds) % 1))
}

/** IoT sensor detection ring. */
function SensorRing({ position, time, colour }: { position: [number, number, number]; time: number | null; colour: string }) {
  const ring = useRef<THREE.Mesh>(null)
  usePhase(1.6, time, (t) => {
    if (!ring.current) return
    ring.current.scale.setScalar(0.4 + t * 2.6)
    ;(ring.current.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - t)
  })
  return (
    <mesh ref={ring} position={position} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[4, 5.2, 32]} />
      <meshBasicMaterial color={colour} transparent opacity={0.6} side={THREE.DoubleSide} />
    </mesh>
  )
}

/** Illustrative cloud node that receives the reading. */
function CloudNode({ position, scale, time }: { position: [number, number, number]; scale: number; time: number | null }) {
  const cloud = useRef<THREE.MeshStandardMaterial>(null)
  usePhase(1.2, time, (t) => { if (cloud.current) cloud.current.emissiveIntensity = 0.3 + t * 0.4 })
  return (
    <group position={position} scale={scale}>
      <mesh>
        <sphereGeometry args={[7, 20, 14]} />
        <meshStandardMaterial ref={cloud} color='#f0f4fa' roughness={0.4} emissive='#4a80d6' transparent opacity={0.92} />
      </mesh>
      <Label position={[0, 11, 0]}>
        <div style={{ background: 'rgba(46,111,206,0.92)', borderRadius: 12, padding: '4px 12px', font: '800 13px Inter, sans-serif', color: '#fff', whiteSpace: 'nowrap' }}>Cloud processing…</div>
      </Label>
    </group>
  )
}

/** Animated data packet travelling from the facility to the cloud. */
function DataPacket({ from, to, time }: { from: [number, number, number]; to: [number, number, number]; time: number | null }) {
  const packet = useRef<THREE.Mesh>(null)
  usePhase(1.8, time, (t) => {
    packet.current?.position.set(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + Math.sin(t * Math.PI) * 12, from[2] + (to[2] - from[2]) * t)
  })
  return <mesh ref={packet}><sphereGeometry args={[1.6, 12, 10]} /><meshBasicMaterial color='#2e6fce' /></mesh>
}

interface StillView { look: { x: number; z: number }; distance: number; bearing: number }

/** Camera position for a still view. */
function stillCamera({ look, distance, bearing }: StillView, viewMode: 'angled' | 'top') {
  const angle = (bearing * Math.PI) / 180
  const flat = distance * 0.78
  const at = new THREE.Vector3(look.x, 0, look.z)
  const offset = viewMode === 'top' ? new THREE.Vector3(0, distance, 0.001) : new THREE.Vector3(Math.cos(angle) * flat, flat * VIEW_SLOPE, Math.sin(angle) * flat)
  return { look: at, position: at.clone().add(offset) }
}

/** One camera for the whole scene: it follows the car or the walker, and glides between still views. */
function SceneCamera({ view, viewMode, travel }: { view: StillView; viewMode: 'angled' | 'top'; travel: RefObject<TravelState | null> }) {
  const controls = useRef<React.ComponentRef<typeof OrbitControls>>(null)
  const { camera } = useThree()
  /** Still view being approached. Cleared on arrival, or when the user takes over. */
  const goal = useRef<ReturnType<typeof stillCamera> | null>(null)
  const started = useRef(false)
  const following = useRef(false)
  const still = useMemo(() => stillCamera(view, viewMode), [view, viewMode])
  useEffect(() => { goal.current = still }, [still])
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
      if (following.current) { following.current = false; goal.current = still }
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
    <OrbitControls ref={controls} enableDamping dampingFactor={0.08} maxPolarAngle={Math.PI / 2.05} minDistance={40} maxDistance={3200} makeDefault onStart={() => { goal.current = null }} />
  )
}

/** Everything that does not move. Kept apart, so a moving car does not redraw it. */
const StaticCampus = memo(function StaticCampus({ focusLandmark, taken, selected, onSelect }: { focusLandmark: string | null; taken: string; selected: string | null; onSelect: (id: string) => void }) {
  const buildings = useMemo(() => buildingMeshSpecs(), [])
  const roads = useMemo(() => roadMeshSpecs(), [])
  const parkings = useMemo(() => parkingMeshSpecs(), [])
  const markers = useMemo(() => landmarkMarkerSpecs(), [])
  const lake = useMemo(() => lakeSpec(), [])
  const greenery = useMemo(() => greenerySpecs(), [])
  const extent = useMemo(() => groundExtent(), [])
  return (
    <>
      {/* Reaches into the haze, so the campus has no visible edge. */}
      <mesh position={[extent.centreX, 0, extent.centreZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[9000, 48]} />
        <meshStandardMaterial color={PALETTE.ground} roughness={1} />
      </mesh>

      {greenery.map((patch, i) => (
        <mesh key={i} position={[patch.x, 0.25, patch.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[patch.r, 24]} />
          <meshStandardMaterial color={PALETTE.grass} roughness={1} />
        </mesh>
      ))}

      <mesh position={[0, 0.4, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <shapeGeometry args={[new THREE.Shape(lake.map((p) => new THREE.Vector2(p.x, -p.z)))]} />
        <meshStandardMaterial color={PALETTE.lake} roughness={0.3} metalness={0.2} />
      </mesh>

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
        <Parking key={spec.key} spec={spec} showLabel taken={taken.split(' ').includes(spec.facilityId)} focused={focusLandmark !== null && geoParking.find((p) => p.id === spec.facilityId)?.landmark === focusLandmark} />
      ))}

      <Trees />

      {buildings.map((spec) => (
        <Building key={spec.key} spec={spec} selected={selected === spec.landmarkId} onSelect={() => onSelect(spec.landmarkId)} />
      ))}

      <Hub selected={selected === 'umcentral'} onSelect={() => onSelect('umcentral')} />

      {markers.map((marker) => (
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
  /**
   * Director Mode: the scenario playhead owns the journey and the effects.
   * Occupancy comes from the canonical replay; this scene only draws.
   */
  cinematic?: CinematicDrive | null
}

export interface CinematicDrive extends TravelState {
  /** Playhead in seconds. */
  readonly time: number
}

/** Landmarks in the opening picture of Director Mode. */
const STORY_LANDMARKS = ['fsktm', 'kk10']

/** The scene root: lazily loaded by the campus page and Director Mode. */
export default function CampusScene3D({ focusLandmark, focusParkingId, viewMode, demoJourney = false, onLandmarkSelect, cinematic }: CampusScene3DProps) {
  const parkings = useMemo(() => parkingMeshSpecs(), [])
  const markers = useMemo(() => landmarkMarkerSpecs(), [])
  const extent = useMemo(() => groundExtent(), [])
  const [selectedLandmark, setSelectedLandmark] = useState<string | null>(null)
  const isCinematic = !!cinematic
  const view = useMemo<StillView>(() => {
    const buildings = buildingMeshSpecs()
    // Parking focus wins: the camera targets the actual facility surface, from a side with a free view.
    const parking = focusParkingId ? parkings.find((p) => p.facilityId === focusParkingId) : undefined
    if (parking) {
      const look = centroid(parking.boundary)
      // Small areas are seen from closer by.
      const reach = Math.max(...parking.boundary.map((p) => Math.hypot(p.x - look.x, p.z - look.z)))
      return { look, distance: Math.min(230, Math.max(130, reach * 7)), bearing: clearBearing([look, ...parking.boundary], buildings) }
    }
    // The buildings, not the map pin, which can stand at the edge of a site.
    const own = focusLandmark ? buildings.filter((b) => b.landmarkId === focusLandmark) : []
    if (own.length > 0) return { look: centroid(own.map((b) => centroid(b.polygon))), distance: 480, bearing: DEFAULT_BEARING }
    if (focusLandmark === 'umcentral') return { look: UM_CENTRAL_HUB.at, distance: 300, bearing: DEFAULT_BEARING }
    const marker = focusLandmark ? markers.find((m) => m.id === focusLandmark) : undefined
    if (marker) return { look: marker.world, distance: 480, bearing: DEFAULT_BEARING }
    // Director Mode opens on the part of campus where its story happens.
    if (isCinematic) return { look: centroid(markers.filter((m) => STORY_LANDMARKS.includes(m.id)).map((m) => m.world)), distance: 900, bearing: DEFAULT_BEARING }
    return { look: { x: extent.centreX, z: extent.centreZ }, distance: 2300, bearing: DEFAULT_BEARING }
  }, [focusParkingId, focusLandmark, markers, parkings, extent, isCinematic])

  const demo = useDemoJourney(demoJourney && !cinematic)
  const travel = cinematic ?? demo
  const travelRef = useRef<TravelState | null>(travel)
  useEffect(() => { travelRef.current = travel })

  // Always the latest callback, without redrawing the campus when it changes.
  const selectRef = useRef(onLandmarkSelect)
  useEffect(() => { selectRef.current = onLandmarkSelect })
  const select = useMemo(() => (id: string) => { setSelectedLandmark(id); selectRef.current?.(id) }, [])

  // Areas whose arrival space is in use by a car that is drawn on its own.
  const taken = travel ? parkings.filter((p) => [travel.car, travel.visitor].some((car) => car && pointInPolygon({ x: car.x, y: car.z }, p.boundary.map((q) => ({ x: q.x, y: q.z }))))).map((p) => p.facilityId).join(' ') : ''
  const sensing = travel?.sensingId ? parkings.find((p) => p.facilityId === travel.sensingId) : undefined
  const sensor = sensing && centroid(sensing.boundary)
  const time = cinematic ? cinematic.time : null
  // The cloud floats behind the parking area, inside the picture, and is drawn to the scale of the view.
  const scale = Math.min(1, view.distance / 230)
  const cloud: [number, number, number] | null = sensor ? [sensor.x - Math.cos((view.bearing * Math.PI) / 180) * 26 * scale, 26 * scale, sensor.z - Math.sin((view.bearing * Math.PI) / 180) * 26 * scale] : null
  const start = useMemo(() => stillCamera(view, viewMode).position.toArray(), []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <SceneGuard>
      <Canvas shadows="percentage" dpr={[1, 1.75]} gl={{ antialias: true }} onCreated={({ gl }) => { gl.toneMapping = THREE.NeutralToneMapping }} camera={{ fov: 40, near: 3, far: 9000, position: start }} style={{ width: '100%', height: '100%', background: SKY }}>
        <Daylight />

        <StaticCampus focusLandmark={focusLandmark} taken={taken} selected={selectedLandmark} onSelect={select} />

        {sensor && cloud && (
          <group>
            <SensorRing position={[sensor.x, 1.6, sensor.z]} time={time} colour="#2f8a57" />
            <DataPacket from={[sensor.x, 3, sensor.z]} to={cloud} time={time} />
            <CloudNode position={cloud} scale={scale} time={time} />
          </group>
        )}

        {travel?.route && <NavigationRoute path={travel.route.leg.path} colour={travel.route.kind === 'driving' ? '#2e6fce' : '#ef476f'} width={travel.route.kind === 'driving' ? 4 : 2.2} share={travel.route.share} />}
        {travel?.car && <MovingCar x={travel.car.x} y={LAYER.lot} z={travel.car.z} heading={travel.car.heading} colour='#2f6fe0' scale={guidedScale(travel.route)} />}
        {travel?.visitor && <MovingCar x={travel.visitor.x} y={LAYER.lot} z={travel.visitor.z} heading={travel.visitor.heading} colour='#ffffff' scale={1} />}
        {travel?.walker && (
          <group position={[travel.walker.x, LAYER.lot, travel.walker.z]} scale={1.5}>
            <mesh position={[0, 1.4, 0]} castShadow>
              <capsuleGeometry args={[0.55, 1.6, 6, 12]} />
              <meshStandardMaterial color='#ef476f' roughness={0.5} />
            </mesh>
            <mesh position={[0, 3.1, 0]} castShadow>
              <sphereGeometry args={[0.5, 12, 10]} />
              <meshStandardMaterial color='#f4d9c6' roughness={0.7} />
            </mesh>
          </group>
        )}

        <SceneCamera view={view} viewMode={viewMode} travel={travelRef} />
      </Canvas>
    </SceneGuard>
  )
}
