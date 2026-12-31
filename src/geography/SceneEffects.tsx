import { useMemo, useRef, type ReactNode } from 'react'
import { Html } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { carGeometry, cloudGeometry } from './models'
import { trafficCar, trafficLanes } from './traffic'

type Spot = [number, number, number]

/**
 * Text that stays upright on screen. It waits until the canvas is connected:
 * mounting earlier makes the library recreate every label, and one could stay empty.
 */
export function Label({ position, children }: { position: Spot; children: ReactNode }) {
  const connected = useThree((state) => state.events.connected)
  return connected ? <Html position={position} center zIndexRange={[14, 0]}>{children}</Html> : null
}

/** Seconds since an effect began: from the playhead in Director Mode, so pausing stops it, and from the clock elsewhere. */
function useSeconds(since: number | null, draw: (seconds: number) => void) {
  const first = useRef<number | null>(null)
  useFrame(({ clock }) => {
    first.current ??= clock.elapsedTime
    draw(since ?? clock.elapsedTime - first.current)
  })
}

/** Rings that spread on the ground around a vehicle. */
function Rings({ at, since, colour, size }: { at: Spot; since: number | null; colour: string; size: number }) {
  const group = useRef<THREE.Group>(null)
  useSeconds(since, (seconds) => group.current?.children.forEach((child, i) => {
    const phase = (seconds / 1.8 + i / 3) % 1
    const started = seconds / 1.8 + i / 3 >= 1 || i === 0
    child.visible = started
    child.scale.setScalar(size * (0.35 + phase))
    ;((child as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - phase)
  }))
  return (
    <group ref={group} position={at}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.86, 1, 48]} />
          <meshBasicMaterial color={colour} transparent depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  )
}

const PACKETS = 5

/** Small points of data that travel along a curve. */
function Packets({ from, to, since, delay, colour, size }: { from: Spot; to: Spot; since: number | null; delay: number; colour: string; size: number }) {
  const group = useRef<THREE.Group>(null)
  const curve = useMemo(() => new THREE.QuadraticBezierCurve3(new THREE.Vector3(...from), new THREE.Vector3(from[0] * 0.7 + to[0] * 0.3, Math.max(from[1], to[1]), from[2] * 0.7 + to[2] * 0.3), new THREE.Vector3(...to)), [from, to])
  const path = useMemo(() => new THREE.BufferGeometry().setFromPoints(curve.getPoints(40)), [curve])
  useSeconds(since, (seconds) => group.current?.children.forEach((child, i) => {
    const run = (seconds - delay) / 1.6 - i / PACKETS
    child.visible = run > 0
    if (run > 0) curve.getPoint(run % 1, child.position)
  }))
  return (
    <>
      <lineSegments geometry={path}><lineBasicMaterial color={colour} transparent opacity={0.55} /></lineSegments>
      <group ref={group}>
        {Array.from({ length: PACKETS }, (_, i) => <mesh key={i} visible={false}><sphereGeometry args={[size, 12, 10]} /><meshBasicMaterial color={colour} /></mesh>)}
      </group>
    </>
  )
}

function Tag({ colour, children }: { colour: string; children: ReactNode }) {
  return <div style={{ background: colour, borderRadius: 12, padding: '5px 13px', font: '800 13px Inter, sans-serif', color: '#fff', whiteSpace: 'nowrap', boxShadow: '0 3px 10px rgba(34,52,92,0.28)' }}>{children}</div>
}

/** Seconds after the detection at which the reading reaches the cloud, and at which drivers have it. */
const AT_CLOUD = 1.6
const SHARED = 3.2

/**
 * One detection, step by step: the sensor notices the vehicle, sends its
 * reading to the cloud, and the new count is shared. Illustrative. The count
 * itself comes from the simulation store.
 */
export function SensorStory({ vehicle, cloud, since, scale }: { vehicle: Spot; cloud: Spot; since: number | null; scale: number }) {
  const body = useRef<THREE.Group>(null)
  useSeconds(since, (seconds) => { body.current?.position.set(0, Math.sin(seconds * 1.4) * 0.6 * scale, 0) })
  const text = since === null || (since >= AT_CLOUD && since < SHARED) ? 'Cloud: updating availability' : since < AT_CLOUD ? 'Sensor: vehicle detected' : 'New count shared with drivers'
  return (
    <group>
      <Rings at={vehicle} since={since} colour="#1fa267" size={7} />
      <Packets from={vehicle} to={cloud} since={since} delay={0.4} colour="#2e6fce" size={0.55 * scale + 0.2} />
      <group position={cloud}>
        <group ref={body} scale={scale}>
          <mesh geometry={cloudGeometry()}>
            <meshStandardMaterial vertexColors roughness={0.9} emissive="#9cc3ff" emissiveIntensity={0.25} />
          </mesh>
        </group>
        <Label position={[0, 9 * scale, 0]}><Tag colour={since !== null && since < AT_CLOUD ? '#1b8a56' : '#2e6fce'}>{text}</Tag></Label>
      </group>
    </group>
  )
}

/** The guided driver receives an update on the road. */
export function DriverNotice({ car, since }: { car: Spot; since: number }) {
  const above = useMemo<Spot>(() => [car[0], car[1] + 11, car[2]], [car])
  return (
    <group>
      <Rings at={car} since={since} colour="#2e6fce" size={8} />
      <Packets from={above} to={car} since={since} delay={0} colour="#2e6fce" size={0.4} />
      <Label position={above}><Tag colour="#d2335a">Faculty zone A is full</Tag></Label>
    </group>
  )
}

/** Background cars, all in one draw. */
export function Traffic({ time, y }: { time: number | null; y: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const cars = useMemo(() => trafficLanes().flatMap((lane) => lane.cars.map((car) => ({ lane, ...car }))), [])
  const place = useMemo(() => new THREE.Object3D(), [])
  const coloured = useRef(false)
  useFrame(({ clock }) => {
    const target = mesh.current
    if (!target) return
    const now = time ?? clock.elapsedTime
    cars.forEach((car, i) => {
      const at = trafficCar(car.lane, car.start, now)
      place.position.set(at.x, y, at.z)
      place.rotation.set(0, (-at.heading * Math.PI) / 180, 0)
      place.scale.setScalar(Math.max(0.001, at.scale))
      place.updateMatrix()
      target.setMatrixAt(i, place.matrix)
      if (!coloured.current) target.setColorAt(i, new THREE.Color(car.colour))
    })
    if (!coloured.current && target.instanceColor) { target.instanceColor.needsUpdate = true; coloured.current = true }
    target.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[carGeometry(), undefined, cars.length]} castShadow frustumCulled={false}>
      <meshStandardMaterial vertexColors roughness={0.6} />
    </instancedMesh>
  )
}
