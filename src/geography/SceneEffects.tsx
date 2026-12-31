import { useMemo, useRef, type ReactNode } from 'react'
import { Html } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { carGeometry } from './models'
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

/** The guided driver receives an update on the road: a rose bell over the car, which turns blue once they choose. */
export function DriverNotice({ car, since, full, chosen }: { car: Spot; since: number; full: string; chosen: string | null }) {
  const body = useRef<THREE.Group>(null)
  const colour = chosen ? '#2e6fce' : '#ef476f'
  useFrame(({ camera }) => {
    const group = body.current
    if (!group) return
    const grow = Math.min(1, since / 0.35)
    const far = camera.position.distanceTo(group.position)
    group.scale.setScalar(Math.max(0.01, grow * Math.min(4, Math.max(0.8, far / 55))))
    // Rings like a bell for a moment, then hangs still.
    group.rotation.z = Math.sin(since * 16) * 0.22 * Math.max(0, 1 - since / 2.2)
  })
  return (
    <group>
      <group ref={body} position={[car[0], car[1] + 3.4, car[2]]}>
        <mesh rotation={[Math.PI, 0, 0]} position={[0, 0.5, 0]}><coneGeometry args={[0.55, 1, 4]} /><meshBasicMaterial color={colour} /></mesh>
        <mesh position={[0, 1.7, 0]}><octahedronGeometry args={[0.95]} /><meshBasicMaterial color={colour} /></mesh>
        <mesh position={[0, 1.7, 0]}><octahedronGeometry args={[1.25]} /><meshBasicMaterial color={colour} wireframe /></mesh>
      </group>
      <Label position={[car[0], car[1] + 11, car[2]]}>
        <div style={{ background: colour, borderRadius: 14, padding: '7px 15px', font: '800 14px Manrope, Inter, sans-serif', color: '#fff', whiteSpace: 'nowrap', boxShadow: `0 6px 20px ${colour}66`, opacity: Math.min(1, since / 0.35) }}>{chosen ? `Driver chose ${chosen}` : `${full} is full`}</div>
      </Label>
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
