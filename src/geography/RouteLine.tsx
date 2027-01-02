import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { drivenPath, pointAt, poseAt, type JourneyLeg } from './demoVehicle'
import { evenPoints, GroundMesh, type GroundPoint } from './groundShapes'
import { turnsOf } from './guidance'
import { Label } from './SceneEffects'

/** The way ahead: a slim line with moving arrows for driving, dots for walking, and a pin at the end. */
const COLOUR = { driving: '#2e6fce', walking: '#ef476f' }
const Y = 1.12
/** Metres between two arrows, and how fast they move. */
const GAP = 8
const SPEED = 9
const ARROWS = 44

function flatArrow() {
  const shape = new THREE.Shape([[-0.75, 0.62], [0.02, 0.62], [0.72, 0], [0.02, -0.62], [-0.75, -0.62], [-0.06, 0]].map(([x, y]) => new THREE.Vector2(x, y)))
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2)
}

let arrow: THREE.BufferGeometry | null = null
let dot: THREE.BufferGeometry | null = null
let pin: THREE.BufferGeometry | null = null
const arrowGeometry = () => (arrow ??= flatArrow())
const dotGeometry = () => (dot ??= new THREE.CircleGeometry(0.52, 14).rotateX(-Math.PI / 2))
/** A map pin whose point stands on the ground. */
const pinGeometry = () => (pin ??= new THREE.LatheGeometry([[0, 0], [0.35, 0.9], [1.05, 2.3], [1.5, 3.3], [1.62, 4], [1.45, 4.8], [0.95, 5.4], [0, 5.65]].map(([x, y]) => new THREE.Vector2(x, y)), 28))

function Line({ points, share, width, y, colour, opacity, order = 3 }: { order?: number; points: GroundPoint[]; share: number; width: number; y: number; colour: string; opacity: number }) {
  const geometry = useMemo(() => new GroundMesh().ribbon(points, width, y, false).build(), [points, width, y])
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => {
    const pieces = points.length - 1
    const passed = Math.min(pieces, Math.floor(pieces * share))
    geometry.setDrawRange(passed * 6, (pieces - passed) * 6)
  }, [geometry, points, share])
  return <mesh geometry={geometry} renderOrder={order}><meshBasicMaterial color={colour} transparent opacity={opacity} depthWrite={false} /></mesh>
}

export function RouteLine({ leg, share, kind, time, afar = false }: { /** The whole trip is seen from high above, so the line is drawn much wider. */ afar?: boolean; leg: JourneyLeg; share: number; kind: 'driving' | 'walking'; time: number | null }) {
  const path = useMemo(() => (kind === 'driving' ? drivenPath(leg) : leg.path), [leg, kind])
  const points = useMemo(() => evenPoints(path, 2), [path])
  const marks = useRef<THREE.InstancedMesh>(null)
  const wide = useRef<THREE.Group>(null)
  const place = useMemo(() => new THREE.Object3D(), [])
  const end = path.at(-1)!
  const driving = kind === 'driving'
  useFrame(({ camera, clock }) => {
    const now = time ?? clock.elapsedTime
    const here = pointAt(path, share)
    const height = camera.position.y
    // From high above, a wider line and larger arrows keep the way readable.
    const large = Math.min(3.4, Math.max(1, height / 42))
    if (wide.current) wide.current.visible = driving && height > 48
    const target = marks.current
    if (!target) return
    const gap = (driving ? GAP : 2.3) * (driving ? large : Math.min(2, large))
    const done = share * leg.lengthM
    const first = driving ? done + 5 + gap - ((done + 5 - now * SPEED) % gap + gap) % gap : Math.ceil((done + 1.5) / gap) * gap
    for (let i = 0; i < ARROWS; i++) {
      const at = first + i * gap
      const pose = poseAt(path, at / leg.lengthM, 1.5)
      place.position.set(pose.x, Y + (driving ? 0.14 : 0.06), pose.z)
      place.rotation.set(0, (-pose.heading * Math.PI) / 180, 0)
      const fade = Math.min(1, (at - done) / 8, (ARROWS - i) / 8)
      place.scale.setScalar(at < leg.lengthM - 1 ? Math.max(0.001, fade * (driving ? large * (height > 48 ? 1.25 : 0.9) : Math.min(2, large))) : 0.001)
      place.updateMatrix()
      target.setMatrixAt(i, place.matrix)
    }
    target.instanceMatrix.needsUpdate = true
    void here
  })
  return (
    <>
      {driving && <Line points={points} share={share} width={2.5} y={Y} colour="#ffffff" opacity={0.92} />}
      {driving && <Line points={points} share={share} width={1.75} y={Y + 0.05} colour={COLOUR.driving} opacity={1} />}
      {driving && <group ref={wide} visible={false}><Line points={points} share={share} width={5.6} y={Y + 0.02} colour="#ffffff" opacity={0.9} /><Line points={points} share={share} width={4} y={Y + 0.07} colour={COLOUR.driving} opacity={1} /></group>}
      {afar && <Line points={points} share={share} width={driving ? 17 : 11} order={5} y={Y + 0.3} colour="#ffffff" opacity={0.92} />}
      {afar && <Line points={points} share={share} width={driving ? 11 : 7} order={6} y={Y + 0.6} colour={COLOUR[kind]} opacity={1} />}
      <instancedMesh ref={marks} args={[driving ? arrowGeometry() : dotGeometry(), undefined, ARROWS]} frustumCulled={false} renderOrder={4}>
        <meshBasicMaterial color={driving ? '#ffffff' : COLOUR.walking} depthWrite={false} transparent />
      </instancedMesh>
      {driving && <TurnSigns leg={leg} path={path} share={share} />}
      <EndPin x={end.x} z={end.z} colour={COLOUR[kind]} time={time} />
    </>
  )
}

/** A small sign over the next two turns. */
function TurnSigns({ leg, path, share }: { leg: JourneyLeg; path: GroundPoint[]; share: number }) {
  const done = share * leg.lengthM
  const next = turnsOf(leg).filter((t) => t.at > done + 6 && t.at < done + 330).slice(0, 2)
  return next.map((t) => {
    const at = pointAt(path, t.at / leg.lengthM)
    return (
      <Label key={t.at} position={[at.x, 6.5, at.z]}>
        <div style={{ display: 'grid', justifyItems: 'center' }}>
          <div style={{ width: 34, height: 34, borderRadius: '50% 50% 50% 6px', transform: 'rotate(-45deg)', background: 'linear-gradient(135deg,#4d95f5,#1f56b8)', border: '3px solid #fff', boxShadow: '0 4px 12px rgba(31,77,159,0.4)', display: 'grid', placeItems: 'center' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" style={{ transform: `rotate(45deg) scaleX(${t.way === 'left' ? 1 : -1})` }}><path d="M14 20v-9a3 3 0 0 0-3-3H5M9 4L5 8l4 4" /></svg>
          </div>
        </div>
      </Label>
    )
  })
}

function EndPin({ x, z, colour, time }: { x: number; z: number; colour: string; time: number | null }) {
  const group = useRef<THREE.Group>(null)
  useFrame(({ camera, clock }) => {
    if (!group.current) return
    const far = Math.hypot(camera.position.x - x, camera.position.y, camera.position.z - z)
    group.current.scale.setScalar(Math.min(9, Math.max(0.75, far / 95)))
    group.current.position.y = 1 + Math.abs(Math.sin((time ?? clock.elapsedTime) * 2.1)) * 0.9 * group.current.scale.x
  })
  return (
    <group ref={group} position={[x, 1, z]}>
      <mesh geometry={pinGeometry()} castShadow><meshStandardMaterial color={colour} roughness={0.35} emissive={colour} emissiveIntensity={0.25} /></mesh>
      <mesh position={[0, 3.95, 0]}><sphereGeometry args={[1.08, 20, 14]} /><meshStandardMaterial color="#ffffff" roughness={0.5} emissive="#ffffff" emissiveIntensity={0.3} depthTest={false} /></mesh>
    </group>
  )
}
