import { memo, useMemo, useRef, useState, useEffect, type ReactNode, type RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Html } from '@react-three/drei'
import * as THREE from 'three'
import { buildingMeshSpecs, roadMeshSpecs, parkingMeshSpecs, landmarkMarkerSpecs, lakeSpec, greenerySpecs, groundExtent, PALETTE, type BuildingMeshSpec, type ParkingMeshSpec, type RoadMeshSpec } from './scene3d'
import { geoParking } from './geographicSelectors'
import { evenPoints, GroundMesh, type GroundPoint } from './groundShapes'
import { SceneGuard } from './SceneGuard'
import { clearBearing, DEFAULT_BEARING, VIEW_SLOPE } from './viewBearing'
import { useSimulationStore } from '../simulation/useSimulationStore'
import { buildFsktmJourney, pointAt, type JourneyLeg } from './demoVehicle'

/**
 * Interactive 3D campus scene (Sprint 1): a recognisable architectural
 * miniature over the corrected geography with hero landmarks, parking
 * environments, tropical trees and live availability labels from the
 * canonical simulation store. Decorative markings carry no sensor states.
 */

const softDaylight = { sun: '#fff2dd', ambient: '#f0f4fa', intensity: 1.1 }

/** Extrude a footprint into a building with a styled roof. */
function Building({ spec, selected, onSelect }: { spec: BuildingMeshSpec; selected: boolean; onSelect: (key: string) => void }) {
  const geometry = useMemo(() => {
    const shape = new THREE.Shape(spec.polygon.map((p) => new THREE.Vector2(p.x, -p.z)))
    const geo = new THREE.ExtrudeGeometry(shape, { depth: spec.height, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.8, bevelSegments: 1 })
    geo.rotateX(-Math.PI / 2)
    return geo
  }, [spec])
  const size = boundingSize(spec.polygon)
  const centre = centroid(spec.polygon)
  return (
    <group onClick={(e) => { e.stopPropagation(); onSelect(spec.key) }}>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial color={selected ? '#ffffff' : spec.wall} roughness={0.88} metalness={0} />
      </mesh>
      {spec.style === 'fsktm' && (
        <>
          <mesh position={[centre.x, spec.height + 1.2, centre.z]} castShadow>
            <boxGeometry args={[size.x * 0.55, 2.2, size.z * 0.45]} />
            <meshStandardMaterial color={spec.roof} roughness={0.75} />
          </mesh>
          <mesh position={[centre.x + size.x * 0.4, spec.height + 1.6, centre.z - size.z * 0.2]} rotation={[0, 0.4, 0]} castShadow>
            <cylinderGeometry args={[size.z * 0.28, size.z * 0.28, 3.2, 18, 1, false, 0, Math.PI]} />
            <meshStandardMaterial color={spec.roof} roughness={0.7} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[centre.x, 2.5, centre.z + size.z / 2]}>
            <boxGeometry args={[size.x * 0.98, 1.1, 0.5]} />
            <meshStandardMaterial color={spec.accent} roughness={0.6} />
          </mesh>
          <mesh position={[centre.x, spec.height * 0.5, centre.z - size.z / 2]}>
            <boxGeometry args={[size.x * 0.3, spec.height * 0.72, 0.4]} />
            <meshStandardMaterial color='#9fc4dd' roughness={0.15} metalness={0.55} />
          </mesh>
        </>
      )}
      {spec.style === 'umcentral-hub' && (
        <>
          {[-1, 0, 1].map((i) => (
            <group key={i} position={[centre.x + i * size.x * 0.3, 0, centre.z]}>
              <mesh position={[0, spec.height * 0.55 + 3, 0]} castShadow>
                <boxGeometry args={[size.x * 0.24, 1.4, size.z * 0.55]} />
                <meshStandardMaterial color={spec.accent} roughness={0.55} />
              </mesh>
              {[-1, 1].map((j) => (
                <mesh key={j} position={[j * size.x * 0.1, (spec.height * 0.55 + 3) / 2, j > 0 ? 3 : -3]}>
                  <cylinderGeometry args={[0.45, 0.45, spec.height * 0.55 + 3, 8]} />
                  <meshStandardMaterial color={j > 0 ? '#e3c13b' : spec.accent} roughness={0.5} />
                </mesh>
              ))}
            </group>
          ))}
        </>
      )}
      {spec.style === 'dtc' && (
        <>
          <mesh position={[centre.x, spec.height + 1.6, centre.z]} castShadow>
            <boxGeometry args={[size.x * 1.18, 2.6, size.z * 1.18]} />
            <meshStandardMaterial color={spec.roof} roughness={0.95} />
          </mesh>
          {[-0.3, 0.3].map((f) => (
            <mesh key={f} position={[centre.x + f * size.x, spec.height * 0.55, centre.z + size.z * 0.42]} castShadow>
              <cylinderGeometry args={[2.6, 2.6, spec.height * 0.85, 14]} />
              <meshStandardMaterial color={spec.wall} roughness={0.92} />
            </mesh>
          ))}
        </>
      )}
      {spec.style === 'chancellery' && (
        <>
          {[0.25, 0.45, 0.65].map((f) => (
            <mesh key={f} position={[centre.x, spec.height * f, centre.z + size.z / 2]}>
              <boxGeometry args={[size.x * 0.92, spec.height * 0.1, 0.4]} />
              <meshStandardMaterial color={spec.accent} roughness={0.2} metalness={0.5} />
            </mesh>
          ))}
          <mesh position={[centre.x, 5, centre.z + size.z / 2 + 3]} castShadow>
            <boxGeometry args={[size.x * 0.35, 0.7, 7]} />
            <meshStandardMaterial color={spec.wall} roughness={0.7} />
          </mesh>
          <mesh position={[centre.x - size.x * 0.25, spec.height * 0.62, centre.z - size.z / 2]}>
            <torusGeometry args={[size.z * 0.16, 0.9, 10, 20, Math.PI]} />
            <meshStandardMaterial color={spec.accent} roughness={0.4} />
          </mesh>
        </>
      )}
      {(spec.style === 'sports' || spec.style === 'hospital') && (
        <mesh position={[centre.x, spec.height + 1, centre.z]} castShadow>
          <boxGeometry args={[size.x * 0.9, 1.8, size.z * 0.9]} />
          <meshStandardMaterial color={spec.roof} roughness={0.65} />
        </mesh>
      )}
      {(spec.style === 'residential' || spec.style === 'residential-sign') && (
        <mesh position={[centre.x, spec.height + 0.9, centre.z]} castShadow>
          <boxGeometry args={[size.x * 0.95, 1.6, size.z * 0.95]} />
          <meshStandardMaterial color={spec.accent} roughness={0.8} />
        </mesh>
      )}
      {spec.style === 'law-brick' && (
        <mesh position={[centre.x, spec.height + 1, centre.z]} castShadow>
          <boxGeometry args={[size.x * 0.9, 1.8, size.z * 0.9]} />
          <meshStandardMaterial color={spec.roof} roughness={0.85} />
        </mesh>
      )}
      {!['fsktm', 'umcentral-hub', 'dtc', 'chancellery', 'sports', 'hospital', 'residential', 'residential-sign', 'law-brick'].includes(spec.style) && (
        <mesh position={[centre.x, spec.height + 0.4, centre.z]}>
          <boxGeometry args={[size.x * 0.92, 0.8, size.z * 0.92]} />
          <meshStandardMaterial color={spec.roof} roughness={0.85} />
        </mesh>
      )}
    </group>
  )
}

function boundingSize(polygon: { x: number; z: number }[]): { x: number; z: number } {
  const xs = polygon.map((p) => p.x)
  const zs = polygon.map((p) => p.z)
  return { x: Math.max(...xs) - Math.min(...xs), z: Math.max(...zs) - Math.min(...zs) }
}

/** Heights that keep flat layers apart, in metres. */
const LAYER = { path: 0.55, service: 0.65, road: 0.75, lot: 0.85, marking: 0.97, route: 1.15 }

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

/** Parking surface with markings and live availability label. */
function Parking({ spec, showLabel, focused }: { spec: ParkingMeshSpec; showLabel: boolean; focused: boolean }) {
  const area = useSimulationStore((state) => state.areas.find((a) => a.id === spec.facilityId))
  const availability = area ? { free: area.totalBays - area.occupiedBays, status: area.status } : null
  const surface = useDisposed(useMemo(() => {
    const mesh = new GroundMesh().area(spec.boundary, LAYER.lot)
    if (spec.access.length > 1) mesh.ribbon(spec.access, 5, LAYER.service)
    return mesh.build()
  }, [spec]))
  const markings = useDisposed(useMemo(() => {
    const mesh = new GroundMesh()
    const edge = [...spec.boundary, spec.boundary[0]!]
    mesh.ribbon(edge, 0.5, LAYER.marking, false)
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
      <mesh geometry={markings}><meshStandardMaterial color={spec.markings[0]?.colour === 'yellow' ? '#f3d98a' : '#ffffff'} roughness={0.9} /></mesh>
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

/** Tropical tree. */
function Tree({ position, scale }: { position: [number, number, number]; scale: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 2.2, 0]} castShadow>
        <cylinderGeometry args={[0.5, 0.7, 4.4, 6]} />
        <meshStandardMaterial color='#8a6a4a' roughness={1} />
      </mesh>
      <mesh position={[0, 5.6, 0]} castShadow>
        <icosahedronGeometry args={[3, 0]} />
        <meshStandardMaterial color='#6fae5c' roughness={1} flatShading />
      </mesh>
      <mesh position={[0.8, 4.4, 0.5]} castShadow>
        <icosahedronGeometry args={[1.9, 0]} />
        <meshStandardMaterial color='#7fbc68' roughness={1} flatShading />
      </mesh>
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

/** Three.js turns from x towards -z, while headings run from x towards +z. */
const turn = (heading: number) => (-heading * Math.PI) / 180

/** Drawn larger than life, so the guided car stays readable in a campus-sized scene. */
const CAR_SCALE = 1.7

/** A car. The guided one is blue. */
function Car({ position, headingDeg, colour }: { position: [number, number, number]; headingDeg: number; colour: string }) {
  return (
    <group position={position} rotation={[0, turn(headingDeg), 0]} scale={CAR_SCALE}>
      <mesh position={[0, 1.1, 0]} castShadow>
        <boxGeometry args={[4.4, 1.1, 2]} />
        <meshStandardMaterial color={colour} roughness={0.4} metalness={0.2} />
      </mesh>
      <mesh position={[-0.3, 1.95, 0]} castShadow>
        <boxGeometry args={[2.4, 0.9, 1.8]} />
        <meshStandardMaterial color='#cfe2f7' roughness={0.15} metalness={0.4} />
      </mesh>
      {[-1.4, 1.4].map((x) => [-0.95, 0.95].map((z) => (
        <mesh key={x + '-' + z} position={[x, 0.55, z]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.55, 0.55, 0.4, 14]} />
          <meshStandardMaterial color='#22252a' roughness={0.9} />
        </mesh>
      )))}
      {[1, -1].map((z) => (
        <group key={z}>
          <mesh position={[2.15, 1.15, z * 0.65]}><boxGeometry args={[0.2, 0.3, 0.5]} /><meshStandardMaterial color='#fff7d9' emissive='#fff3c2' emissiveIntensity={0.8} /></mesh>
          <mesh position={[-2.15, 1.15, z * 0.65]}><boxGeometry args={[0.2, 0.3, 0.5]} /><meshStandardMaterial color='#ef476f' emissive='#ef476f' emissiveIntensity={0.5} /></mesh>
        </group>
      ))}
    </group>
  )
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
const StaticCampus = memo(function StaticCampus({ focusLandmark, selected, onSelect }: { focusLandmark: string | null; selected: string | null; onSelect: (id: string) => void }) {
  const buildings = useMemo(() => buildingMeshSpecs(), [])
  const roads = useMemo(() => roadMeshSpecs(), [])
  const parkings = useMemo(() => parkingMeshSpecs(), [])
  const markers = useMemo(() => landmarkMarkerSpecs(), [])
  const lake = useMemo(() => lakeSpec(), [])
  const greenery = useMemo(() => greenerySpecs(), [])
  const extent = useMemo(() => groundExtent(), [])
  const trees = useMemo(() => {
    const list: { x: number; z: number; s: number }[] = []
    let seed = 42
    const rand = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280 }
    for (const patch of greenery) {
      const count = Math.max(4, Math.round(patch.r / 26))
      for (let i = 0; i < count; i++) {
        const a = rand() * Math.PI * 2
        const r = patch.r * (0.35 + rand() * 0.6)
        list.push({ x: patch.x + Math.cos(a) * r, z: patch.z + Math.sin(a) * r, s: 0.7 + rand() * 0.7 })
      }
    }
    return list
  }, [greenery])

  return (
    <>
      <mesh position={[extent.centreX, -1, extent.centreZ]} receiveShadow>
        <boxGeometry args={[extent.width, 2, extent.depth]} />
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

      <Roads roads={roads} colour={PALETTE.path} y={LAYER.path} />
      <Roads roads={roads} colour={PALETTE.serviceRoad} y={LAYER.service} />
      <Roads roads={roads} colour={PALETTE.road} y={LAYER.road} />

      {markers.map((marker) => marker.siteBoundary && (
        <mesh key={'site-' + marker.id} position={[0, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <shapeGeometry args={[new THREE.Shape(marker.siteBoundary.map((p) => new THREE.Vector2(p.x, -p.z)))]} />
          <meshStandardMaterial color='#c9d8ae' roughness={1} transparent opacity={0.6} />
        </mesh>
      ))}

      {parkings.map((spec) => (
        <Parking key={spec.key} spec={spec} showLabel focused={focusLandmark !== null && geoParking.find((p) => p.id === spec.facilityId)?.landmark === focusLandmark} />
      ))}

      {trees.map((tree, i) => (
        <Tree key={i} position={[tree.x, 0, tree.z]} scale={tree.s} />
      ))}

      {buildings.map((spec) => (
        <Building key={spec.key} spec={spec} selected={selected === spec.landmarkId} onSelect={() => onSelect(spec.landmarkId)} />
      ))}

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

  const sensing = travel?.sensingId ? parkings.find((p) => p.facilityId === travel.sensingId) : undefined
  const sensor = sensing && centroid(sensing.boundary)
  const time = cinematic ? cinematic.time : null
  // The cloud floats behind the parking area, inside the picture, and is drawn to the scale of the view.
  const scale = Math.min(1, view.distance / 230)
  const cloud: [number, number, number] | null = sensor ? [sensor.x - Math.cos((view.bearing * Math.PI) / 180) * 26 * scale, 26 * scale, sensor.z - Math.sin((view.bearing * Math.PI) / 180) * 26 * scale] : null
  const start = useMemo(() => stillCamera(view, viewMode).position.toArray(), []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <SceneGuard>
      <Canvas shadows dpr={[1, 1.75]} gl={{ antialias: true }} onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12 }} camera={{ fov: 40, near: 3, far: 9000, position: start }} style={{ width: '100%', height: '100%', background: '#dfe9f2' }}>
        <color attach='background' args={['#dfe9f2']} />
        <directionalLight position={[extent.centreX + 700, 1100, extent.centreZ + 500]} intensity={softDaylight.intensity} color={softDaylight.sun} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-2200} shadow-camera-right={2200} shadow-camera-top={2200} shadow-camera-bottom={-2200} shadow-camera-far={4000} />
        <ambientLight intensity={0.45} color={softDaylight.ambient} />
        <hemisphereLight args={['#f2f7fd', '#e3ecdc', 0.45]} />

        <StaticCampus focusLandmark={focusLandmark} selected={selectedLandmark} onSelect={select} />

        {sensor && cloud && (
          <group>
            <SensorRing position={[sensor.x, 1.6, sensor.z]} time={time} colour="#2f8a57" />
            <DataPacket from={[sensor.x, 3, sensor.z]} to={cloud} time={time} />
            <CloudNode position={cloud} scale={scale} time={time} />
          </group>
        )}

        {travel?.route && <NavigationRoute path={travel.route.leg.path} colour={travel.route.kind === 'driving' ? '#2e6fce' : '#ef476f'} width={travel.route.kind === 'driving' ? 4 : 2.2} share={travel.route.share} />}
        {travel?.car && <Car position={[travel.car.x, LAYER.lot, travel.car.z]} headingDeg={travel.car.heading} colour='#2f6fe0' />}
        {travel?.visitor && <Car position={[travel.visitor.x, LAYER.lot, travel.visitor.z]} headingDeg={travel.visitor.heading} colour='#f3f5f8' />}
        {travel?.walker && (
          <group position={[travel.walker.x, LAYER.lot, travel.walker.z]} scale={CAR_SCALE}>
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
