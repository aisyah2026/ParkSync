import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { treeSpecs, type TreeKind, type TreeSpec } from './landscape'
import { carGeometry, motorcycleGeometry, treeGeometry } from './models'
import type { ParkedCar } from './parkedCars'

/** Three.js turns from x towards -z, while headings run from x towards +z. */
const turn = (heading: number) => (-heading * Math.PI) / 180

interface Placed { x: number; y: number; z: number; turn: number; scale: number; colour?: string }

/** Many copies of one model in a single draw. */
function Copies({ geometry, items, room }: { geometry: THREE.BufferGeometry; items: Placed[]; room: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const invalidate = useThree((state) => state.invalidate)
  useLayoutEffect(() => {
    const target = mesh.current
    if (!target) return
    const place = new THREE.Object3D()
    const colour = new THREE.Color()
    items.forEach((item, i) => {
      place.position.set(item.x, item.y, item.z)
      place.rotation.set(0, item.turn, 0)
      place.scale.setScalar(item.scale)
      place.updateMatrix()
      target.setMatrixAt(i, place.matrix)
      target.setColorAt(i, colour.set(item.colour ?? '#ffffff'))
    })
    target.count = items.length
    target.instanceMatrix.needsUpdate = true
    if (target.instanceColor) target.instanceColor.needsUpdate = true
    target.computeBoundingSphere()
    invalidate()
  }, [items, invalidate])
  return (
    <instancedMesh ref={mesh} args={[geometry, undefined, room]} castShadow receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.75} />
    </instancedMesh>
  )
}

/** Cars or motorcycles standing in one parking area. */
export function ParkedVehicles({ cars, motorcycle, room, y }: { cars: ParkedCar[]; motorcycle: boolean; room: number; y: number }) {
  const items = useMemo(() => cars.map((car) => ({ x: car.x, y, z: car.z, turn: turn(car.heading), scale: 1, colour: car.colour })), [cars, y])
  return room > 0 ? <Copies geometry={motorcycle ? motorcycleGeometry() : carGeometry()} items={items} room={room} /> : null
}

/** One car with its own position, for the guided driver and other drivers. */
export function MovingCar({ x, y, z, heading, colour, scale }: { x: number; y: number; z: number; heading: number; colour: string; scale: number }) {
  return (
    <mesh geometry={carGeometry()} position={[x, y, z]} rotation={[0, turn(heading), 0]} scale={scale} castShadow>
      <meshStandardMaterial vertexColors color={colour} roughness={0.45} />
    </mesh>
  )
}

/** Trees in square blocks, so blocks outside the picture cost nothing. */
const BLOCK = 450

export const Trees = memo(function Trees() {
  const blocks = useMemo(() => {
    const groups = new Map<string, { kind: TreeKind; items: Placed[] }>()
    const add = (tree: TreeSpec) => {
      const id = `${tree.kind}:${Math.floor(tree.x / BLOCK)}:${Math.floor(tree.z / BLOCK)}`
      if (!groups.has(id)) groups.set(id, { kind: tree.kind, items: [] })
      groups.get(id)!.items.push({ x: tree.x, y: 0, z: tree.z, turn: tree.turn, scale: tree.scale })
    }
    treeSpecs().forEach(add)
    return [...groups]
  }, [])
  return <>{blocks.map(([id, { kind, items }]) => <Copies key={id} geometry={treeGeometry(kind)} items={items} room={items.length} />)}</>
})

/** Direction of the sun: late morning, from the south-east. */
const SUN = new THREE.Vector3(0.52, 0.76, 0.3).normalize()
export const SKY = '#e6f0fc'
const SHADOW_MAP = 2048

/**
 * Daylight, haze and shadows that follow the camera. Shadows cover only the
 * part in view, so they stay sharp close by and soft from afar.
 */
export function Daylight() {
  const sun = useRef<THREE.DirectionalLight>(null)
  const fog = useRef<THREE.Fog>(null)
  const covered = useRef(0)
  useFrame(({ camera, controls, scene }) => {
    const light = sun.current
    const look = (controls as unknown as { target?: THREE.Vector3 } | null)?.target
    if (!light || !look) return
    const distance = camera.position.distanceTo(look)
    // In steps, so the shadow does not shimmer while the camera glides.
    const reach = [110, 220, 450, 900, 1800].find((r) => r >= distance * 0.75) ?? 1800
    const shadow = light.shadow.camera
    if (covered.current !== reach) {
      covered.current = reach
      Object.assign(shadow, { left: -reach, right: reach, top: reach, bottom: -reach, near: 10, far: reach * 4 + 400 })
      shadow.updateProjectionMatrix()
      light.shadow.normalBias = reach / 900
    }
    const texel = (reach * 2) / SHADOW_MAP * 8
    const x = Math.round(look.x / texel) * texel
    const z = Math.round(look.z / texel) * texel
    if (light.target.position.x !== x || light.target.position.z !== z || light.userData.reach !== reach) {
      light.userData.reach = reach
      light.target.position.set(x, 0, z)
      light.position.set(x, 0, z).addScaledVector(SUN, reach * 2 + 200)
      light.target.updateMatrixWorld()
    }
    if (!light.target.parent) scene.add(light.target)
    if (fog.current) {
      fog.current.near = distance * 0.95 + 60
      fog.current.far = distance * 2.4 + 1100
    }
    if (camera instanceof THREE.PerspectiveCamera) {
      // A nearer limit that grows with distance keeps flat layers apart from afar.
      const near = Math.max(3, distance * 0.05)
      if (Math.abs(camera.near - near) > near * 0.1) { camera.near = near; camera.updateProjectionMatrix() }
    }
  })
  return (
    <>
      <color attach="background" args={[SKY]} />
      <fog ref={fog} attach="fog" args={[SKY, 800, 3500]} />
      <directionalLight ref={sun} intensity={2.3} color="#fff4e2" castShadow shadow-mapSize-width={SHADOW_MAP} shadow-mapSize-height={SHADOW_MAP} shadow-radius={3} />
      <hemisphereLight args={['#eaf3ff', '#cfe6cf', 1.7]} />
    </>
  )
}
