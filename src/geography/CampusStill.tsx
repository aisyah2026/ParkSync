import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { demoAreas } from '../data/demo/areas'
import { withOccupied } from '../data/demo/areas'
import { useSimulationStore } from '../simulation/useSimulationStore'
import { SCENE_METRES } from './campusAtlas'
import { aim, pictureMatrix } from './stillCamera'
import { StaticCampus } from './CampusScene3D'
import { plantingSpecs, treeSpecs } from './landscape'
import { parkingMeshSpecs } from './scene3d'
import { Daylight, MovingCar } from './SceneDetails'
import { surroundingBuildings } from './surroundings'
import { pointInPolygon } from './validation'

/**
 * Development only: draws one still picture of the 3D campus for
 * `tools/campus/render.mjs`. The picture, its camera matrix and what buildings
 * hide come from the same camera, so everything drawn on top fits exactly.
 */
export interface StillSpec {
  id: string
  width: number
  height: number
  fov: number
  /** World metres. */
  position: [number, number, number]
  look: [number, number, number]
  trees?: number
  /** Counts that differ from the start of the simulation. */
  occupied?: Record<string, number>
  cars?: { x: number; z: number; heading: number; colour: string }[]
  /** Small round sensors on the ground. */
  sensors?: { x: number; z: number }[]
  /** Areas whose arrival space stays free. */
  taken?: string
  /** Where the haze begins and ends, in camera distances. */
  haze?: [number, number]
  /** Only this piece of the campus, on a white base and without a sky. */
  island?: Island
}

export interface Island {
  x: number
  z: number
  /** Half the length and half the depth in metres. */
  half: [number, number]
  /** Direction of the long side, in degrees. */
  bearing: number
  corner: number
  /** Colours of the base from top to bottom, and its rim and height in metres. */
  base: { rim: number; height: number; colours: [string, string] } | null
}

/** Outline of an island in world metres, in order around its middle. */
function islandOutline({ x, z, half, bearing, corner }: Island, grow = 0) {
  const [a, b, r] = [half[0] + grow, half[1] + grow, Math.max(0.5, corner + grow)]
  const turn = (bearing * Math.PI) / 180
  const out: THREE.Vector2[] = []
  for (const [sx, sz, from] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]] as const) for (let k = 0; k <= 4; k++) {
    const t = ((from + k * 22.5) * Math.PI) / 180
    const [u, v] = [sx * (a - r) + Math.cos(t) * r, sz * (b - r) + Math.sin(t) * r]
    out.push(new THREE.Vector2(x + u * Math.cos(turn) - v * Math.sin(turn), z + u * Math.sin(turn) + v * Math.cos(turn)))
  }
  return out
}

const whole = new Map<unknown[], unknown[]>()
/** Leaves out what would stand across the edge of an island. The lists are the cached ones that the scene draws. */
function cutTo(island?: Island) {
  parkingMeshSpecs()
  plantingSpecs()
  const edge = island && islandOutline(island, -1.5).map((p) => ({ x: p.x, y: p.y }))
  const keep = <Item,>(list: Item[], points: (item: Item) => { x: number; z: number }[]) => {
    if (!whole.has(list)) whole.set(list, [...list])
    const all = whole.get(list) as Item[]
    list.length = 0
    for (const item of all) if (!edge || points(item).every((p) => pointInPolygon({ x: p.x, y: p.z }, edge))) list.push(item)
  }
  keep(surroundingBuildings(), (b) => b.polygon)
  keep(treeSpecs(), (t) => [t])
}

function Shutter({ spec, points, onDone }: { spec: StillSpec; points: number[][]; onDone: (shot: { matrix: number[][]; hidden: number[] }) => void }) {
  const { camera, controls, set, gl, scene } = useThree()
  const frames = useRef(0)
  const target = useMemo(() => ({ target: new THREE.Vector3(...spec.look) }), [spec])
  useEffect(() => {
    frames.current = 0
    set({ controls: target as never })
    const eye = camera as THREE.PerspectiveCamera
    aim(eye, spec)
  }, [spec, camera, set, target])
  useFrame(() => {
    frames.current += 1
    if (frames.current < 4) gl.render(scene, camera)
    if (frames.current !== 4 || controls !== (target as never)) return
    const eye = camera as THREE.PerspectiveCamera
    eye.updateMatrixWorld()
    const matrix = pictureMatrix(eye, spec)
    // What stands in front of each route point: distances are drawn and read back.
    const shown: THREE.Object3D[] = []
    scene.traverse((item) => { if (item instanceof THREE.InstancedMesh && item.visible) { item.visible = false; shown.push(item) } })
    const [dw, dh] = [Math.round(spec.width / 2), Math.round(spec.height / 2)]
    const depth = new THREE.WebGLRenderTarget(dw, dh, { type: THREE.FloatType })
    const material = new THREE.ShaderMaterial({
      vertexShader: 'varying float d; void main(){ vec4 p = modelViewMatrix * vec4(position,1.0); d = -p.z; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying float d; void main(){ gl_FragColor = vec4(d,0.0,0.0,1.0); }',
    })
    const before = [scene.overrideMaterial, scene.background] as const
    scene.overrideMaterial = material
    scene.background = null
    gl.setRenderTarget(depth)
    gl.render(scene, eye)
    const pixels = new Float32Array(dw * dh * 4)
    gl.readRenderTargetPixels(depth, 0, 0, dw, dh, pixels)
    gl.setRenderTarget(null)
    ;[scene.overrideMaterial, scene.background] = before
    shown.forEach((item) => { item.visible = true })
    depth.dispose()
    const at = new THREE.Vector3()
    const hidden: number[] = []
    points.forEach(([east, north], i) => {
      at.set(east! * SCENE_METRES, 1.4, -north! * SCENE_METRES).applyMatrix4(eye.matrixWorldInverse)
      const distance = -at.z
      if (distance < 1) return
      at.applyMatrix4(eye.projectionMatrix)
      if (Math.abs(at.x) > 1 || Math.abs(at.y) > 1) return
      const u = Math.min(dw - 1, Math.floor(((at.x + 1) / 2) * dw))
      const v = Math.min(dh - 1, Math.floor(((at.y + 1) / 2) * dh))
      const seen = pixels[(v * dw + u) * 4]!
      if (seen > 0 && seen < distance - Math.max(3, distance * 0.02)) hidden.push(i)
    })
    if (spec.island) {
      const island = spec.island
      const edge = islandOutline(island)
      // Walls cut by the edge show their inner side.
      scene.traverse((item) => { if (item instanceof THREE.Mesh) for (const m of [item.material].flat()) (m as THREE.Material).side = THREE.DoubleSide })
      scene.background = null
      gl.setClearColor('#000000', 0)
      gl.clippingPlanes = edge.map((p, i) => {
        const q = edge[(i + 1) % edge.length]!
        const normal = new THREE.Vector3(-(q.y - p.y), 0, q.x - p.x).normalize()
        return new THREE.Plane(normal, -normal.x * p.x - normal.z * p.y)
      })
      gl.render(scene, eye)
      gl.clippingPlanes = []
      if (island.base) {
        const { rim, height, colours } = island.base
        const bottom = new THREE.Scene()
        bottom.add(new THREE.HemisphereLight('#ffffff', '#cfdcf5', 2.3))
        const sun = new THREE.DirectionalLight('#ffffff', 1.3)
        sun.position.set(-60, 100, 80)
        bottom.add(sun)
        const shape = new THREE.Shape(islandOutline(island, rim).map((p) => new THREE.Vector2(p.x, -p.y)))
        const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: true, bevelSize: height * 0.16, bevelThickness: height * 0.16, bevelSegments: 4 }), [new THREE.MeshStandardMaterial({ color: colours[0], roughness: 0.6 }), new THREE.MeshStandardMaterial({ color: colours[1], roughness: 0.6 })])
        slab.rotation.x = -Math.PI / 2
        slab.position.y = -height * 1.16 - 0.15
        bottom.add(slab)
        gl.autoClear = false
        gl.render(bottom, eye)
        gl.autoClear = true
      }
    } else gl.render(scene, eye)
    onDone({ matrix, hidden })
    // Drawing by hand, so the finished picture stays until it is saved.
  }, 1)
  return null
}

declare global {
  interface Window { __still?: (spec: StillSpec, points: number[][]) => Promise<{ matrix: number[][]; hidden: number[] }> }
}

const nothing = () => undefined

export function CampusStill() {
  const [job, setJob] = useState<{ spec: StillSpec; points: number[][]; done: (shot: { matrix: number[][]; hidden: number[] }) => void } | null>(null)
  useEffect(() => {
    window.__still = (spec, points) => new Promise((done) => {
      useSimulationStore.setState({ areas: demoAreas.map((area) => (spec.occupied?.[area.id] === undefined ? area : withOccupied(area, spec.occupied[area.id]!))) })
      cutTo(spec.island)
      setJob({ spec, points, done })
    })
  }, [])
  if (!job) return <p>Ready</p>
  const { spec } = job
  return (
    <div style={{ width: spec.width, height: spec.height }}>
      <Canvas shadows="percentage" dpr={1} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }} onCreated={({ gl }) => { gl.toneMapping = THREE.NeutralToneMapping }} camera={{ fov: spec.fov, near: 3, far: 24000, position: spec.position }}>
        <Daylight haze={spec.haze} />
        <StaticCampus key={spec.island ? spec.id : 'whole'} plain treeShare={spec.trees ?? 1} focusLandmark={null} taken={spec.taken ?? ''} marks="" quiet={null} selected={null} onSelect={nothing} />
        {spec.cars?.map((car, i) => <MovingCar key={i} {...car} y={0.85} scale={1} />)}
        {spec.sensors?.map((at, i) => (
          <group key={i} position={[at.x, 0.98, at.z]}>
            <mesh receiveShadow><cylinderGeometry args={[0.26, 0.3, 0.12, 28]} /><meshStandardMaterial color="#f4f8ff" roughness={0.5} /></mesh>
            <mesh position={[0, 0.07, 0]}><cylinderGeometry args={[0.13, 0.13, 0.04, 24]} /><meshBasicMaterial color="#35c9ff" /></mesh>
          </group>
        ))}
        <Shutter spec={spec} points={job.points} onDone={job.done} />
      </Canvas>
    </div>
  )
}
