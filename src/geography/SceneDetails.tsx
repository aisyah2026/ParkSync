import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { GroundMesh } from './groundShapes'
import { plantingSpecs, treeSpecs, type TreeKind, type TreeSpec } from './landscape'
import { carGeometry, lampGeometry, motorcycleGeometry, shrubGeometry, treeGeometry } from './models'
import type { ParkedCar } from './parkedCars'
import { SolidMesh } from './solidMesh'
import { pavingTexture, shadowTexture } from './textures'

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
  return room > 0 ? (
    <>
      <Copies geometry={motorcycle ? motorcycleGeometry() : carGeometry()} items={items} room={room} />
      <ContactShadows items={items} room={room} y={y + 0.14} length={motorcycle ? 2.6 : 6} width={motorcycle ? 1.2 : 3.1} />
    </>
  ) : null
}

/** One car with its own position, for the guided driver and other drivers. */
export function MovingCar({ x, y, z, heading, colour, scale }: { x: number; y: number; z: number; heading: number; colour: string; scale: number }) {
  return (
    <group position={[x, y, z]} rotation={[0, turn(heading), 0]} scale={scale}>
      <mesh geometry={carGeometry()} castShadow><meshStandardMaterial vertexColors color={colour} roughness={0.35} metalness={0.1} /></mesh>
      <mesh geometry={discGeometry()} position={[0, 0.16, 0]} scale={[6, 1, 3.2]} renderOrder={3}><meshBasicMaterial map={shadowTexture()} transparent depthWrite={false} opacity={0.85} /></mesh>
    </group>
  )
}

/** Soft dark discs under trees and cars, which tie them to the ground. */
function ContactShadows({ items, room, y, length, width }: { items: Placed[]; room: number; y: number; length: number; width: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const target = mesh.current
    if (!target) return
    const place = new THREE.Object3D()
    items.forEach((item, i) => {
      place.position.set(item.x, y, item.z)
      place.rotation.set(0, item.turn, 0)
      place.scale.set(length * item.scale, 1, width * item.scale)
      place.updateMatrix()
      target.setMatrixAt(i, place.matrix)
    })
    target.count = items.length
    target.instanceMatrix.needsUpdate = true
    target.computeBoundingSphere()
  }, [items, y, length, width])
  return (
    <instancedMesh ref={mesh} args={[discGeometry(), undefined, Math.max(1, room)]} renderOrder={2}>
      <meshBasicMaterial map={shadowTexture()} transparent depthWrite={false} opacity={0.8} />
    </instancedMesh>
  )
}

let disc: THREE.BufferGeometry | null = null
const discGeometry = () => (disc ??= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2))

/** Trees in square blocks, so blocks outside the picture cost nothing and far blocks use simpler crowns. */
const BLOCK = 330
/** Metres from the camera within which trees are drawn in detail. */
const DETAIL = 520
const quality = { trees: DETAIL, treeShadows: true }
/** Below this many pictures a second the scene draws less. */
const SLOW = 24

/** Keeps the scene usable on a slow computer: first fewer pixels, then simpler trees without cast shadows, which are most of the work. It never adds detail back, so nothing flickers. */
export function QualityGuard({ onSlow }: { onSlow: () => void }) {
  const run = useRef({ step: 0, frames: 0, seconds: 0, wait: 2 })
  useEffect(() => () => { quality.trees = DETAIL; quality.treeShadows = true }, [])
  useFrame((_, delta) => {
    const r = run.current
    // A long pause is a hidden tab, not a slow computer. The first seconds are spent on loading.
    if (r.step > 1 || delta > 3) return
    if (r.wait > 0) { r.wait -= delta; return }
    r.frames += 1
    r.seconds += delta
    if (r.seconds < 2) return
    if (r.frames / r.seconds < SLOW) {
      if (r.step === 0) onSlow()
      else { quality.trees = 150; quality.treeShadows = false }
      r.step += 1
      r.wait = 1
    }
    r.frames = 0
    r.seconds = 0
  })
  return null
}
const TINTS = ['#ffffff', '#f4ffe9', '#e9f6ee', '#fffbe6', '#dff2e4']

function TreeBlock({ kind, items }: { kind: TreeKind; items: Placed[] }) {
  const near = useRef<THREE.Group>(null)
  const far = useRef<THREE.Group>(null)
  const middle = useMemo(() => new THREE.Vector3(items.reduce((s, t) => s + t.x, 0) / items.length, 0, items.reduce((s, t) => s + t.z, 0) / items.length), [items])
  useFrame(({ camera }) => {
    const close = camera.position.distanceTo(middle) < quality.trees
    if (near.current) near.current.visible = close
    if (far.current) far.current.visible = !close
    for (const group of [near.current, far.current]) if (group?.children[0]) group.children[0].castShadow = quality.treeShadows
  })
  return (
    <>
      <group ref={near} visible={false}>
        <Copies geometry={treeGeometry(kind)} items={items} room={items.length} />
        <ContactShadows items={items} room={items.length} y={0.52} length={kind === 'rain' ? 11 : kind === 'palm' ? 5 : 6.4} width={kind === 'rain' ? 11 : kind === 'palm' ? 5 : 6.4} />
      </group>
      <group ref={far}><Copies geometry={treeGeometry(kind, false)} items={items} room={items.length} /></group>
    </>
  )
}

export const Trees = memo(function Trees({ share = 1 }: { share?: number }) {
  const blocks = useMemo(() => {
    const groups = new Map<string, { kind: TreeKind; items: Placed[] }>()
    const add = (tree: TreeSpec, i: number) => {
      const id = `${tree.kind}:${Math.floor(tree.x / BLOCK)}:${Math.floor(tree.z / BLOCK)}`
      if (!groups.has(id)) groups.set(id, { kind: tree.kind, items: [] })
      groups.get(id)!.items.push({ x: tree.x, y: 0, z: tree.z, turn: tree.turn, scale: tree.scale, colour: TINTS[i % TINTS.length] })
    }
    // Golden-ratio steps thin the trees evenly.
    treeSpecs().forEach((tree, i) => { if ((i * 0.618034) % 1 < share) add(tree, i) })
    return [...groups]
  }, [share])
  return <>{blocks.map(([id, { kind, items }]) => <TreeBlock key={id} kind={kind} items={items} />)}</>
})

/** Hedges, shrubs, lamps and pavements. */
export const Planting = memo(function Planting() {
  const specs = useMemo(() => plantingSpecs(), [])
  const shrubs = useMemo(() => specs.shrubs.map((s) => ({ ...s, y: 0.2 })), [specs])
  const lamps = useMemo(() => specs.lamps.map((l) => ({ x: l.x, y: 0.3, z: l.z, turn: l.turn, scale: 1 })), [specs])
  const [hedges, pavements] = useMemo(() => {
    const solid = new SolidMesh()
    specs.hedges.forEach(([a, b], i) => {
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1
      solid.box({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, { x: (b.x - a.x) / l, z: (b.z - a.z) / l }, l + 0.1, 1.15, 0, 0.95 + (i % 3) * 0.09, ['#5dab68', '#66b370', '#57a363'][i % 3]!, ['#79c47f', '#83cb86', '#72bd79'][i % 3]!)
    })
    const flat = new GroundMesh()
    for (const line of specs.pavements) flat.ribbon(line, 1.9, 0.5, false)
    return [solid.build(), flat.build()]
  }, [specs])
  useEffect(() => () => { hedges.dispose(); pavements.dispose() }, [hedges, pavements])
  return (
    <>
      <mesh geometry={hedges} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={1} /></mesh>
      <mesh geometry={pavements} receiveShadow><meshStandardMaterial color="#f1e6e6" map={pavingTexture()} roughness={1} /></mesh>
      <Copies geometry={shrubGeometry()} items={shrubs} room={shrubs.length} />
      <Copies geometry={lampGeometry()} items={lamps} room={lamps.length} />
    </>
  )
})

/** Direction of the sun: late morning, from the south-east. */
const SUN = new THREE.Vector3(0.62, 0.62, 0.36).normalize()
export const SKY = '#e6f0fc'
const SHADOW_MAP = 2048

/**
 * Daylight, haze and shadows that follow the camera. Shadows cover only the
 * part in view, so they stay sharp close by and soft from afar.
 */
export function Daylight({ haze }: { /** Start and end of the haze in camera distances, for rendered pictures. */ haze?: [number, number] }) {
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
      fog.current.near = haze ? distance * haze[0] : distance * 1.25 + 80
      fog.current.far = haze ? distance * haze[1] : distance * 2.9 + 1500
    }
    if (camera instanceof THREE.PerspectiveCamera) {
      // A nearer limit that grows with distance keeps flat layers apart from afar.
      const near = Math.max(3, distance * (haze ? 0.25 : 0.05))
      if (Math.abs(camera.near - near) > near * 0.1) { camera.near = near; camera.updateProjectionMatrix() }
    }
  })
  return (
    <>
      <color attach="background" args={[SKY]} />
      <fog ref={fog} attach="fog" args={[SKY, 800, 3500]} />
      <directionalLight ref={sun} intensity={2.6} color="#ffefd6" castShadow shadow-mapSize-width={SHADOW_MAP} shadow-mapSize-height={SHADOW_MAP} shadow-radius={3} />
      <hemisphereLight args={['#eaf2ff', '#dcebdd', 2.15]} />
    </>
  )
}
