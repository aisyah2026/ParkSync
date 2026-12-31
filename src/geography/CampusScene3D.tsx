import { useMemo, useRef, useState, useEffect } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Html } from '@react-three/drei'
import * as THREE from 'three'
import { buildingMeshSpecs, roadMeshSpecs, parkingMeshSpecs, landmarkMarkerSpecs, lakeSpec, greenerySpecs, groundExtent, PALETTE, type BuildingMeshSpec, type ParkingMeshSpec } from './scene3d'
import { geoParking } from './geographicSelectors'
import { useSimulationStore } from '../simulation/useSimulationStore'
import { buildFsktmJourney, pointAt, FSKTM_JOURNEY_SCHEDULE } from './demoVehicle'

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

/** A road or path as a flat ribbon following the geometry. */
function Road({ spec }: { spec: { key: string; path: { x: number; z: number }[]; width: number; colour: string } }) {
  const geometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(spec.path.map((p) => new THREE.Vector3(p.x, 0.15, p.z)))
    return new THREE.TubeGeometry(curve, Math.max(8, spec.path.length * 2), spec.width / 2, 6, false)
  }, [spec])
  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial color={spec.colour} roughness={1} />
    </mesh>
  )
}

/** Parking surface with markings and live availability label. */
function Parking({ spec, showLabel, focused }: { spec: ParkingMeshSpec; showLabel: boolean; focused: boolean }) {
  const area = useSimulationStore((state) => state.areas.find((a) => a.id === spec.facilityId))
  const availability = area ? { free: area.totalBays - area.occupiedBays, status: area.status } : null
  const geometry = useMemo(() => {
    if (spec.boundary.length < 3) return null
    const shape = new THREE.Shape(spec.boundary.map((p) => new THREE.Vector2(p.x, -p.z)))
    return new THREE.ShapeGeometry(shape)
  }, [spec])
  if (!geometry) return null
  const centre = centroid(spec.boundary)
  const size = boundingSize(spec.boundary)
  return (
    <group>
      <mesh geometry={geometry} position={[0, 0.3, 0]} receiveShadow>
        <meshStandardMaterial color={spec.colour} roughness={1} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[centre.x, 0.45, centre.z]}>
        <boxGeometry args={[size.x + 1.2, 0.5, size.z + 1.2]} />
        <meshStandardMaterial color='#f5f5f0' roughness={0.9} />
      </mesh>
      {spec.markings.some((m) => m.kind === 'bays') && size.x > 12 && (
        <group position={[0, 0.55, 0]}>
          {Array.from({ length: Math.max(3, Math.min(12, Math.round(size.x / 9))) }, (_, i) => {
            const rows = Math.max(3, Math.min(12, Math.round(size.x / 9)))
            return (
              <mesh key={i} position={[centre.x - size.x / 2 + (size.x * (i + 1)) / (rows + 1), 0, centre.z]}>
                <boxGeometry args={[0.45, 0.06, size.z * 0.72]} />
                <meshStandardMaterial color='#f7f5e8' roughness={0.8} />
              </mesh>
            )
          })}
        </group>
      )}
      {showLabel && availability && availability.status !== 'unverified' && (
        <Html position={[centre.x, 9, centre.z]} center distanceFactor={focused ? 260 : 420} zIndexRange={[14, 0]}>
          <div style={{ background: 'rgba(255,255,255,0.96)', borderRadius: 14, padding: focused ? '6px 16px' : '4px 12px', font: `800 ${focused ? 20 : 15}px Inter, sans-serif`, color: '#22345c', boxShadow: '0 3px 10px rgba(34,52,92,0.28)', whiteSpace: 'nowrap', border: focused ? '2px solid #2e6fce' : 'none' }}>
            {availability.free} free
          </div>
        </Html>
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


/** Journey animation state (Sprint 2 §2/§3): deterministic, single-event.
 * In cinematic mode the Director playhead owns progress (Sprint 3 3C):
 * progress is derived directly from the route share, no internal clock runs,
 * so pause genuinely pauses the journey. */
function useGuidedJourney(enabled: boolean, cinematic?: CinematicDrive | null) {
  const journey = useMemo(() => buildFsktmJourney(), [])
  const [progress, setProgress] = useState(0)
  const arrivedRef = useRef(false)
  const [arrived, setArrived] = useState(false)
  // Cinematic progress/arrival are pure functions of the playhead share.
  const cinematicProgress = cinematic ? Math.max(0, Math.min(1, cinematic.driveShare)) : null
  const cinematicArrived = cinematic ? cinematic.driveShare >= FSKTM_JOURNEY_SCHEDULE.arrivalAt : null
  useEffect(() => {
    if (!enabled || !journey || cinematic) return
    let raf = 0
    let last = performance.now()
    const SPEED_M_PER_S = 120 // compressed presentation timeline: full journey ≈ 12s
    const step = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      setProgress((p) => {
        const total = journey.drive.lengthM + journey.walk.lengthM
        const next = p + (dt * SPEED_M_PER_S) / total
        return next >= 1 ? 1 : next
      })
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [enabled, journey, cinematic])
  // Apply the parking arrival exactly once when the vehicle reaches the
  // facility. Skipped in cinematic mode: the Director scenario's scripted
  // events already carry occupancy through the canonical replay controller.
  useEffect(() => {
    if (!journey || !enabled || cinematic) return
    if (progress >= FSKTM_JOURNEY_SCHEDULE.arrivalAt && !arrivedRef.current) {
      arrivedRef.current = true
      setArrived(true)
      const sim = useSimulationStore.getState()
      const freeBay = sim.state.bays && Object.values(sim.state.bays).find((b) => b.areaId === journey.facilityId && b.selectable && !b.hasVehicle)
      sim.applyEvent({
        requestId: 'guided-journey-arrival-fsktm',
        type: 'arrival',
        timestamp: sim.clock.millis,
        areaId: journey.facilityId,
        bayId: freeBay?.id,
        vehicleType: 'car',
        source: 'system',
      })
    }
  }, [progress, journey, enabled, cinematic])
  const reset = () => { arrivedRef.current = false; setArrived(false); setProgress(0) }
  return {
    journey,
    progress: cinematic ? cinematicProgress ?? 0 : progress,
    arrived: cinematic ? (cinematicArrived ?? false) : arrived,
    reset,
  }
}

/** The guided demonstration vehicle mesh. */
function GuidedVehicle({ position, headingDeg }: { position: [number, number, number]; headingDeg: number }) {
  return (
    <group position={position} rotation={[0, (headingDeg * Math.PI) / 180, 0]}>
      <mesh position={[0, 1.1, 0]} castShadow>
        <boxGeometry args={[4.4, 1.5, 2]} />
        <meshStandardMaterial color='#4a80d6' roughness={0.4} metalness={0.3} />
      </mesh>
      <mesh position={[-0.3, 2.05, 0]} castShadow>
        <boxGeometry args={[2.4, 1.1, 1.8]} />
        <meshStandardMaterial color='#9fc4dd' roughness={0.15} metalness={0.5} />
      </mesh>
      {[-1.4, 1.4].map((x) => [-0.95, 0.95].map((z) => (
        <mesh key={x + '-' + z} position={[x, 0.55, z]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.55, 0.55, 0.4, 10]} />
          <meshStandardMaterial color='#22252a' roughness={0.9} />
        </mesh>
      )))}
      {[1, -1].map((z) => (
        <mesh key={z} position={[2.2, 1.1, z * 0.65]}>
          <boxGeometry args={[0.3, 0.35, 0.5]} />
          <meshStandardMaterial color='#fff7d9' emissive='#fff3c2' emissiveIntensity={0.8} />
        </mesh>
      ))}
    </group>
  )
}

/** Navigation route ribbon over the drive path (animated reveal via dash offset). */
function NavigationRoute({ path, colour, reveal }: { path: { x: number; z: number }[]; colour: string; reveal: number }) {
  const geometry = useMemo(() => {
    if (path.length < 2) return null
    const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(p.x, 0.55, p.z)))
    const revealEnd = Math.max(0.02, reveal)
    const geo = new THREE.TubeGeometry(curve, Math.max(16, path.length * 3), 1.6, 6, false)
    // Clip by drawing only the revealed fraction via drawRange.
    const count = geo.getIndex()?.count ?? 0
    geo.setDrawRange(0, Math.floor(count * revealEnd))
    return geo
  }, [path, reveal])
  if (!geometry) return null
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial color={colour} transparent opacity={0.92} />
    </mesh>
  )
}

/** Landmark selection ring + label. */
function LandmarkMarker({ spec, selected, onSelect }: { spec: { id: string; shortName: string; world: { x: number; y: number; z: number }; priority: string }; selected: boolean; onSelect: (id: string) => void }) {
  return (
    <group position={[spec.world.x, 0, spec.world.z]} onClick={(e) => { e.stopPropagation(); onSelect(spec.id) }}>
      <mesh position={[0, 0.4, 0]}>
        <cylinderGeometry args={spec.priority === 'primary' ? [10, 10, 0.8, 26] : [7, 7, 0.8, 20]} />
        <meshStandardMaterial color={selected ? '#5f83c9' : '#c3cfdf'} roughness={0.8} transparent opacity={0.85} />
      </mesh>
      <Html position={[0, 12, 0]} center distanceFactor={spec.priority === 'primary' ? 300 : 380} zIndexRange={[14, 0]}>
        <div style={{ font: '900 19px Manrope, sans-serif', color: selected ? '#12234a' : '#2e4470', textShadow: '0 1px 4px rgba(255,255,255,0.95)', whiteSpace: 'nowrap', cursor: 'pointer' }}>
          {spec.shortName}
        </div>
      </Html>
    </group>
  )
}


/** IoT sensor detection ring (Sprint 2 §4A): animated pulse when a vehicle arrives. */
function SensorRing({ position, active, colour }: { position: [number, number, number]; active: boolean; colour: string }) {
  const ring = useRef<THREE.Mesh>(null)
  useEffect(() => {
    if (!active || !ring.current) return
    let raf = 0
    const start = performance.now()
    const step = (now: number) => {
      const t = ((now - start) / 1600) % 1
      if (ring.current) {
        ring.current.scale.setScalar(0.4 + t * 2.6)
        const mat = ring.current.material as THREE.MeshBasicMaterial
        mat.opacity = 0.75 * (1 - t)
      }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [active])
  return (
    <mesh ref={ring} position={position} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[4, 5.2, 24]} />
      <meshBasicMaterial color={colour} transparent opacity={0.6} side={THREE.DoubleSide} />
    </mesh>
  )
}

/** Illustrative cloud + gateway node (Sprint 2 §5): pulses when data flows. */
function CloudNode({ position, active }: { position: [number, number, number]; active: boolean }) {
  const cloud = useRef<THREE.Mesh>(null)
  useEffect(() => {
    if (!active || !cloud.current) return
    let raf = 0
    const start = performance.now()
    const step = (now: number) => {
      const t = ((now - start) / 1200) % 1
      if (cloud.current) {
        const mat = cloud.current.material as THREE.MeshStandardMaterial
        mat.emissiveIntensity = active ? 0.5 + t * 0.8 : 0.1
      }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [active])
  return (
    <group position={position}>
      <mesh ref={cloud}>
        <sphereGeometry args={[7, 16, 12]} />
        <meshStandardMaterial color='#f0f4fa' roughness={0.4} emissive='#4a80d6' emissiveIntensity={0.1} transparent opacity={0.92} />
      </mesh>
      {active && (
        <Html position={[0, 11, 0]} center distanceFactor={420} zIndexRange={[14, 0]}>
          <div style={{ background: 'rgba(46,111,206,0.92)', borderRadius: 12, padding: '4px 12px', font: '800 14px Inter, sans-serif', color: '#fff', whiteSpace: 'nowrap' }}>
            Cloud processing…
          </div>
        </Html>
      )}
    </group>
  )
}

/** Animated data packet travelling from the facility to the cloud. */
function DataPacket({ fromX, fromY, fromZ, toX, toY, toZ, active }: { fromX: number; fromY: number; fromZ: number; toX: number; toY: number; toZ: number; active: boolean }) {
  const packet = useRef<THREE.Mesh>(null)
  useEffect(() => {
    if (!active || !packet.current) return
    let raf = 0
    const start = performance.now()
    const step = (now: number) => {
      const t = ((now - start) / 1800) % 1
      if (packet.current) {
        packet.current.position.set(
          fromX + (toX - fromX) * t,
          fromY + (toY - fromY) * t + Math.sin(t * Math.PI) * 12,
          fromZ + (toZ - fromZ) * t,
        )
      }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [active, fromX, fromY, fromZ, toX, toY, toZ])
  if (!active) return null
  return (
    <mesh ref={packet}>
      <sphereGeometry args={[1.1, 10, 8]} />
      <meshBasicMaterial color='#2e6fce' />
    </mesh>
  )
}

/** Smooth camera focus toward a target world position. */
function CameraFocus({ target, viewMode }: { target: { x: number; z: number } | null; viewMode: 'angled' | 'top' }) {
  const controls = useRef<React.ComponentRef<typeof OrbitControls>>(null)
  const { camera } = useThree()
  const anim = useRef<number | null>(null)
  const targetKey = target ? target.x.toFixed(1) + '|' + target.z.toFixed(1) : 'overview'
  const targetX = target?.x ?? 0
  const targetZ = target?.z ?? 0
  const hasTarget = target !== null
  useEffect(() => {
    const distance = viewMode === 'top' ? 700 : 950
    const targetPos = hasTarget
      ? new THREE.Vector3(targetX, 0, targetZ)
      : new THREE.Vector3(groundExtent().centreX, 0, groundExtent().centreZ)
    const offset = viewMode === 'top'
      ? new THREE.Vector3(0, distance, 0.001)
      : new THREE.Vector3(distance * 0.42, distance * 0.55, distance * 0.42)
    const toPosition = targetPos.clone().add(offset)
    const fromPosition = camera.position.clone()
    const fromTarget = controls.current?.target.clone() ?? new THREE.Vector3()
    const start = performance.now()
    const duration = 1100
    const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const k = ease(t)
      camera.position.lerpVectors(fromPosition, toPosition, k)
      if (controls.current) {
        controls.current.target.lerpVectors(fromTarget, targetPos, k)
        controls.current.update()
      }
      if (t < 1) anim.current = requestAnimationFrame(step)
    }
    anim.current = requestAnimationFrame(step)
    return () => { if (anim.current) cancelAnimationFrame(anim.current) }
  }, [targetKey, targetX, targetZ, hasTarget, viewMode, camera])
  return (
    <OrbitControls
      ref={controls}
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2.05}
      minDistance={40}
      maxDistance={2600}
      makeDefault
    />
  )
}

/** Follow camera for the cinematic drive (Sprint 3 3D): tracks the guided
 * vehicle from behind and above with smooth damping, so presentation
 * recordings get a road-level chase view. Static fallback for none. */
function CinematicCamera({ vehicle, viewMode, staticTarget }: { vehicle: { pos: [number, number, number]; walking: boolean } | null; viewMode: 'angled' | 'top'; staticTarget: { x: number; z: number } | null }) {
  const controls = useRef<React.ComponentRef<typeof OrbitControls>>(null)
  const { camera } = useThree()
  const followPos = useRef(new THREE.Vector3())
  const initialised = useRef(false)
  useFrame(() => {
    if (!controls.current) return
    const follow = vehicle && !vehicle.walking
    if (follow && vehicle) {
      const [x, , z] = vehicle.pos
      // Chase position behind the vehicle's heading.
      const behind = new THREE.Vector3(x, 260, z + 190)
      const target = new THREE.Vector3(x, 4, z)
      if (!initialised.current) {
        camera.position.copy(behind)
        controls.current.target.copy(target)
        initialised.current = true
      } else {
        camera.position.lerp(behind, 0.06)
        controls.current.target.lerp(target, 0.08)
      }
      followPos.current.copy(target)
    } else {
      // Static composition (reuse CameraFocus logic inline for the frame).
      const distance = viewMode === 'top' ? 700 : 950
      const target = staticTarget
        ? new THREE.Vector3(staticTarget.x, 0, staticTarget.z)
        : new THREE.Vector3(groundExtent().centreX, 0, groundExtent().centreZ)
      const offset = viewMode === 'top'
        ? new THREE.Vector3(0, distance, 0.001)
        : new THREE.Vector3(distance * 0.42, distance * 0.55, distance * 0.42)
      const to = target.clone().add(offset)
      if (!initialised.current) {
        camera.position.copy(to)
        controls.current.target.copy(target)
        initialised.current = true
      } else {
        camera.position.lerp(to, 0.045)
        controls.current.target.lerp(target, 0.05)
      }
    }
    controls.current.update()
  })
  return (
    <OrbitControls
      ref={controls}
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2.05}
      minDistance={40}
      maxDistance={2600}
      makeDefault
    />
  )
}

export interface CampusScene3DProps {
  focusLandmark: string | null
  /** Parking facility to focus (world target from parking.json). */
  focusParkingId?: string | null
  viewMode: 'angled' | 'top'
  /** Run the scripted guided-vehicle journey (Sprint 2 demonstration). */
  demoJourney?: boolean
  onLandmarkSelect?: (id: string) => void
  /**
   * Director Mode drive (Sprint 3 3C): the scenario playhead owns the
   * journey. Progress and occupancy come from the canonical scenario
   * replay; this scene only renders what the playhead says.
   */
  cinematic?: CinematicDrive | null
}

/** Playhead-driven journey parameters supplied by Director Mode. */
export interface CinematicDrive {
  /** Route share 0..1 of the driving scene. */
  driveShare: number
  /** Walk leg reveal 0..1 (alternative arrival → destination). */
  walkShare: number
  /** Facility the guided vehicle currently parks at. */
  facilityId: string
  /** Playhead when the scene was last evaluated. */
  startedAt: number
}

/** The scene root: lazily loaded, mounted only on the campus page. */
export default function CampusScene3D({ focusLandmark, focusParkingId, viewMode, demoJourney = false, onLandmarkSelect, cinematic }: CampusScene3DProps) {
  const buildings = useMemo(() => buildingMeshSpecs(), [])
  const roads = useMemo(() => roadMeshSpecs(), [])
  const parkings = useMemo(() => parkingMeshSpecs(), [])
  const markers = useMemo(() => landmarkMarkerSpecs(), [])
  const lake = useMemo(() => lakeSpec(), [])
  const greenery = useMemo(() => greenerySpecs(), [])
  const extent = useMemo(() => groundExtent(), [])
  const [selectedLandmark, setSelectedLandmark] = useState<string | null>(null)
  const focusTarget = useMemo(() => {
    // Parking focus wins: the camera targets the actual facility surface.
    if (focusParkingId) {
      const parking = parkings.find((p) => p.facilityId === focusParkingId)
      if (parking) {
        const c = centroid(parking.boundary)
        return { x: c.x, z: c.z }
      }
    }
    if (!focusLandmark) return null
    const marker = markers.find((m) => m.id === focusLandmark)
    return marker ? { x: marker.world.x, z: marker.world.z } : null
  }, [focusParkingId, focusLandmark, markers, parkings])

  const { journey, progress, arrived } = useGuidedJourney(demoJourney || !!cinematic, cinematic ?? null)
  const journeyActive = demoJourney || !!cinematic
  // Drive phase: progress maps over drive length; walk phase drives the walk leg.
  const driveEnd = journey ? journey.drive.lengthM / (journey.drive.lengthM + journey.walk.lengthM) : 1
  const vehicleState = useMemo(() => {
    if (!journey || !journeyActive) return null
    if (cinematic) {
      // Director-driven: the walk leg starts once the drive share completes;
      // walkShare reveals it across its own scene.
      if (cinematic.driveShare < 1 && cinematic.walkShare <= 0) {
        const at = pointAt(journey.drive.path, Math.min(1, Math.max(0, cinematic.driveShare)))
        return { pos: [at.x, 0, at.z] as [number, number, number], heading: at.heading, walking: false }
      }
      const at = pointAt(journey.walk.path, Math.min(1, Math.max(0, cinematic.walkShare)))
      return { pos: [at.x, 0, at.z] as [number, number, number], heading: at.heading, walking: true }
    }
    if (progress <= driveEnd) {
      const t = driveEnd === 0 ? 0 : progress / driveEnd
      const at = pointAt(journey.drive.path, t)
      return { pos: [at.x, 0, at.z] as [number, number, number], heading: at.heading, walking: false }
    }
    const t = driveEnd === 1 ? 0 : (progress - driveEnd) / (1 - driveEnd)
    const at = pointAt(journey.walk.path, t)
    return { pos: [at.x, 0, at.z] as [number, number, number], heading: at.heading, walking: true }
  }, [journey, progress, journeyActive, driveEnd, cinematic])

  const handleLandmarkSelect = (id: string) => {
    setSelectedLandmark(id)
    onLandmarkSelect?.(id)
  }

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
    <Canvas shadows dpr={[1, 1.75]} gl={{ antialias: true }} onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12 }} camera={{ fov: 40, near: 1, far: 9000, position: [extent.centreX + 700, 800, extent.centreZ + 700] }} style={{ width: '100%', height: '100%', background: '#dfe9f2' }}>
      <color attach='background' args={['#dfe9f2']} />
      <directionalLight position={[extent.centreX + 700, 1100, extent.centreZ + 500]} intensity={softDaylight.intensity} color={softDaylight.sun} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-2200} shadow-camera-right={2200} shadow-camera-top={2200} shadow-camera-bottom={-2200} />
      <ambientLight intensity={0.45} color={softDaylight.ambient} />
      <hemisphereLight args={['#f2f7fd', '#e3ecdc', 0.45]} />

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

      {roads.map((road) => <Road key={road.key} spec={road} />)}

      {markers.map((marker) => marker.siteBoundary && (
        <mesh key={'site-' + marker.id} position={[0, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <shapeGeometry args={[new THREE.Shape(marker.siteBoundary.map((p) => new THREE.Vector2(p.x, -p.z)))]} />
          <meshStandardMaterial color='#c9d8ae' roughness={1} transparent opacity={0.6} />
        </mesh>
      ))}

      {/* Sprint 2 §4/§5: IoT detection + cloud transmission visualisation.
          Cinematic mode ties activation to the Director playhead: effects are
          live while the scenario is in the sensor/arrival scenes. */}
      {journeyActive && journey && (cinematic ? cinematic.driveShare >= FSKTM_JOURNEY_SCHEDULE.arrivalAt && cinematic.walkShare < 0.9 : arrived) && (() => {
        const facility = parkings.find((p) => p.facilityId === (cinematic?.facilityId ?? journey.facilityId))
        const cloudPos = [extent.centreX - 300, 60, extent.centreZ - 200] as [number, number, number]
        const facilityCentre = facility ? centroid(facility.boundary) : { x: extent.centreX, z: extent.centreZ }
        return (
          <group>
            <SensorRing position={[facilityCentre.x, 0.8, facilityCentre.z]} active colour="#2f8a57" />
            <DataPacket fromX={facilityCentre.x} fromY={2} fromZ={facilityCentre.z} toX={cloudPos[0]} toY={cloudPos[1]} toZ={cloudPos[2]} active />
            <CloudNode position={cloudPos} active />
          </group>
        )
      })()}
      {parkings.map((spec) => (
        <Parking key={spec.key} spec={spec} showLabel focused={focusLandmark !== null && geoParking.find((p) => p.id === spec.facilityId)?.landmark === focusLandmark} />
      ))}

      {trees.map((tree, i) => (
        <Tree key={i} position={[tree.x, 0, tree.z]} scale={tree.s} />
      ))}

      {buildings.map((spec) => (
        <Building key={spec.key} spec={spec} selected={selectedLandmark === spec.landmarkId} onSelect={() => handleLandmarkSelect(spec.landmarkId)} />
      ))}

      {/* Sprint 2: guided journey navigation route + vehicle */}
      {journey && journeyActive && vehicleState && (
        <group>
          <NavigationRoute path={journey.drive.path} colour='#2e6fce' reveal={cinematic ? Math.min(1, Math.max(0, cinematic.driveShare)) : Math.min(1, progress / Math.max(0.01, driveEnd))} />
          {(cinematic ? cinematic.walkShare > 0 : progress > FSKTM_JOURNEY_SCHEDULE.walkStartAt) && (
            <NavigationRoute path={journey.walk.path} colour='#c26b1d' reveal={cinematic ? Math.min(1, Math.max(0, cinematic.walkShare)) : Math.min(1, (progress - FSKTM_JOURNEY_SCHEDULE.walkStartAt) / Math.max(0.01, 1 - FSKTM_JOURNEY_SCHEDULE.walkStartAt))} />
          )}
          {(cinematic ? !vehicleState.walking : !vehicleState.walking && progress < FSKTM_JOURNEY_SCHEDULE.arrivalAt) && (
            <GuidedVehicle position={vehicleState.pos} headingDeg={vehicleState.heading} />
          )}
          {cinematic && vehicleState.walking && (
            <group position={vehicleState.pos} rotation={[0, (vehicleState.heading * Math.PI) / 180, 0]}>
              <mesh position={[0, 1.4, 0]} castShadow>
                <capsuleGeometry args={[0.55, 1.6, 6, 12]} />
                <meshStandardMaterial color='#c94f4f' roughness={0.5} />
              </mesh>
              <mesh position={[0, 2.35, 0]} castShadow>
                <sphereGeometry args={[0.5, 12, 10]} />
                <meshStandardMaterial color='#f4d9c6' roughness={0.7} />
              </mesh>
            </group>
          )}
        </group>
      )}

      {markers.map((marker) => (
        <LandmarkMarker key={marker.id} spec={marker} selected={selectedLandmark === marker.id} onSelect={handleLandmarkSelect} />
      ))}

      {cinematic ? (
        <CinematicCamera vehicle={cinematic.driveShare < 1 && cinematic.walkShare <= 0 ? vehicleState : null} viewMode={viewMode} staticTarget={focusTarget} />
      ) : (
        <CameraFocus target={focusTarget} viewMode={viewMode} />
      )}
    </Canvas>
  )
}

/** Fallback view when WebGL is unavailable (7B.1 §7). */
export function WebGLFallback({ message }: { message?: string }) {
  return (
    <div className='flex h-full w-full flex-col items-center justify-center gap-3 rounded-card bg-[#e6edf5] p-8 text-center' role='status'>
      <p className='font-heading text-lg font-extrabold text-navy'>3D view unavailable</p>
      <p className='max-w-sm text-sm leading-relaxed text-ink'>{message ?? 'Your browser does not support WebGL, so the interactive 3D campus cannot be shown here. The 2D campus map remains available.'}</p>
    </div>
  )
}
