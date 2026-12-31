import { useMemo, useRef, useState, useEffect } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls, Html } from '@react-three/drei'
import * as THREE from 'three'
import { buildingMeshSpecs, roadMeshSpecs, parkingMeshSpecs, landmarkMarkerSpecs, lakeSpec, greenerySpecs, groundExtent, PALETTE, type BuildingMeshSpec, type ParkingMeshSpec } from './scene3d'
import { geoParking } from './geographicSelectors'
import { useSimulationStore } from '../simulation/useSimulationStore'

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

export interface CampusScene3DProps {
  focusLandmark: string | null
  viewMode: 'angled' | 'top'
  onLandmarkSelect?: (id: string) => void
}

/** The scene root: lazily loaded, mounted only on the campus page. */
export default function CampusScene3D({ focusLandmark, viewMode, onLandmarkSelect }: CampusScene3DProps) {
  const buildings = useMemo(() => buildingMeshSpecs(), [])
  const roads = useMemo(() => roadMeshSpecs(), [])
  const parkings = useMemo(() => parkingMeshSpecs(), [])
  const markers = useMemo(() => landmarkMarkerSpecs(), [])
  const lake = useMemo(() => lakeSpec(), [])
  const greenery = useMemo(() => greenerySpecs(), [])
  const extent = useMemo(() => groundExtent(), [])
  const [selectedLandmark, setSelectedLandmark] = useState<string | null>(null)
  const focusTarget = useMemo(() => {
    if (!focusLandmark) return null
    const marker = markers.find((m) => m.id === focusLandmark)
    return marker ? { x: marker.world.x, z: marker.world.z } : null
  }, [focusLandmark, markers])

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

      {parkings.map((spec) => (
        <Parking key={spec.key} spec={spec} showLabel focused={focusLandmark !== null && geoParking.find((p) => p.id === spec.facilityId)?.landmark === focusLandmark} />
      ))}

      {trees.map((tree, i) => (
        <Tree key={i} position={[tree.x, 0, tree.z]} scale={tree.s} />
      ))}

      {buildings.map((spec) => (
        <Building key={spec.key} spec={spec} selected={selectedLandmark === spec.landmarkId} onSelect={() => handleLandmarkSelect(spec.landmarkId)} />
      ))}

      {markers.map((marker) => (
        <LandmarkMarker key={marker.id} spec={marker} selected={selectedLandmark === marker.id} onSelect={handleLandmarkSelect} />
      ))}

      <CameraFocus target={focusTarget} viewMode={viewMode} />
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
