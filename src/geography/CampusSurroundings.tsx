import { memo, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { GroundPoint } from './groundShapes'
import { GroundMesh } from './groundShapes'
import { seeded } from './landscape'
import { buildingMeshSpecs, groundExtent, parkingMeshSpecs } from './scene3d'
import { fitRectangle, grown, outward, SolidMesh } from './solidMesh'
import { pitchAreas, surroundingBuildings, waterAreas, type SurroundingBuilding } from './surroundings'
import { facadeTexture } from './textures'
import { pointInPolygon } from './validation'

const HOUSE = { walls: ['#fff8ec', '#fdf1e4', '#f7f4ff', '#fff3ee', '#f1f7ff'], roofs: ['#d98f79', '#c97f70', '#e0a088', '#b98d86', '#8fa3cc'] }
const BLOCK = { walls: ['#ffffff', '#f4f7ff', '#fdf6ea', '#eef4fb'], roofs: ['#cdd8ec', '#bccbe6', '#dfe5f2', '#9fb9e4'] }
const CAMPUS = { walls: ['#fffaf0', '#f7f8ff', '#fdf0e6', '#f3f7fd'], roofs: ['#c9857a', '#7ea6e0', '#d59a83', '#8fb4e6', '#c3cfe6'] }

/** A simple building: textured walls, a rim, and a pitched or flat roof with a little equipment. */
function addBuilding(mesh: SolidMesh, item: SurroundingBuilding) {
  const random = seeded(item.index * 7919 + 13)
  const pick = (list: string[]) => list[Math.floor(random() * list.length)]!
  const outline = outward(item.polygon)
  const fit = fitRectangle(outline)
  if (item.kind === 'open-roof') {
    // Covered walkways and car ports: a thin roof on posts.
    const roof = pick(['#c9857a', '#7ea6e0', '#dfe5f2'])
    mesh.prism(outline, 3.3, 3.6, '#ffffff', roof, true)
    if (fit.fill > 0.9 && fit.width < 9) mesh.gable(fit.at, fit.u, fit.length + 0.4, fit.width + 0.6, 3.6, 0.8, roof, '#ffffff')
    outline.forEach((p) => mesh.box({ x: p.x + (fit.at.x - p.x) * 0.04, z: p.z + (fit.at.z - p.z) * 0.04 }, fit.u, 0.26, 0.26, 0, 3.3, '#9aa5bf'))
    return
  }
  const look = item.kind === 'house' ? HOUSE : item.kind === 'block' ? BLOCK : CAMPUS
  const [wall, roof] = [pick(look.walls), pick(look.roofs)]
  const height = item.floors * 3.2 + 0.4
  mesh.facade(outline, 0, height, item.floors, 3.6, wall)
  if (fit.fill > 0.88 && fit.width < 30 && item.floors < 7) {
    mesh.prism(grown(outline, 0.5), height, height + 0.25, '#ffffff', '#ffffff', true)
    mesh.hip(fit.at, fit.u, fit.length + 1.4, fit.width + 1.4, height + 0.25, Math.min(4.2, fit.width * 0.26), roof)
    return
  }
  mesh.prism(grown(outline, 0.3), height, height + 0.9, '#ffffff', '#ffffff', true)
  mesh.cap(grown(outline, -0.4), height + 0.93, roof)
  if (fit.width > 9) for (let k = 0; k < 2; k++) mesh.box({ x: fit.at.x + fit.u.x * fit.length * (random() - 0.5) * 0.4, z: fit.at.z + fit.u.z * fit.length * (random() - 0.5) * 0.4 }, fit.u, 4, 3, height + 0.9, height + 2.6, '#f4f7fd', '#ffffff')
}

const BLOCK_SIZE = 420

/** Darkens the ground at the foot of walls, fading out, so that buildings stand on it. */
function footShadow(outlines: GroundPoint[][], reach = 3.4): THREE.BufferGeometry {
  const position: number[] = []
  const colour: number[] = []
  for (const outline of outlines) {
    const near = grown(outline, 0)
    const far = grown(outline, reach)
    near.forEach((a, i) => {
      const j = (i + 1) % near.length
      const [b, c, d] = [near[j]!, far[j]!, far[i]!]
      for (const [p, dark] of [[a, 0.34], [c, 0], [b, 0.34], [a, 0.34], [d, 0], [c, 0]] as const) { position.push(p.x, 0.5, p.z); colour.push(0.13, 0.2, 0.34, dark) }
    })
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colour, 4))
  return geometry
}

/** Sports fields, without the ones that lie under a parking area. */
const openPitches = () => {
  const lots = parkingMeshSpecs().map((p) => p.boundary)
  const within = (p: GroundPoint, area: GroundPoint[]) => pointInPolygon({ x: p.x, y: p.z }, area.map((q) => ({ x: q.x, y: q.z })))
  return pitchAreas().filter((pitch) => !lots.some((lot) => lot.some((p) => within(p, pitch.polygon)) || pitch.polygon.some((p) => within(p, lot))))
}

/** The mapped buildings, water and sports fields around the landmarks. Nothing here can be selected. */
export const Surroundings = memo(function Surroundings() {
  const parts = useMemo(() => {
    const blocks = new Map<string, { solid: SolidMesh; outlines: GroundPoint[][] }>()
    for (const item of surroundingBuildings()) {
      if (item.kind === 'bus-shelter' || item.kind === 'fsktm') continue
      const id = `${Math.floor(item.centre.x / BLOCK_SIZE)},${Math.floor(item.centre.z / BLOCK_SIZE)}`
      const block = blocks.get(id) ?? { solid: new SolidMesh(), outlines: [] }
      blocks.set(id, block)
      addBuilding(block.solid, item)
      if (item.kind !== 'open-roof') block.outlines.push(outward(item.polygon))
    }
    const own = buildingMeshSpecs().map((b) => outward(b.polygon))
    const shadows = [...[...blocks.values()].map((b) => b.outlines), own].map((outlines) => footShadow(outlines))
    const flat = (areas: { polygon: GroundPoint[] }[], y: number) => { const mesh = new GroundMesh(); for (const a of areas) mesh.area(a.polygon, y); return mesh.build() }
    const lines = new GroundMesh()
    const pitches = openPitches()
    for (const p of pitches) {
      const fit = fitRectangle(outward(p.polygon))
      if (fit.fill < 0.85) continue
      const v = { x: -fit.u.z, z: fit.u.x }
      const at = (l: number, w: number) => ({ x: fit.at.x + fit.u.x * fit.length * l + v.x * fit.width * w, z: fit.at.z + fit.u.z * fit.length * l + v.z * fit.width * w })
      const w = Math.max(0.2, fit.width * 0.008)
      const edge = [at(-0.45, -0.44), at(0.45, -0.44), at(0.45, 0.44), at(-0.45, 0.44), at(-0.45, -0.44)]
      lines.ribbon(edge, w, 0.62, false).ribbon([at(0, -0.44), at(0, 0.44)], w, 0.62, false)
      for (const s of [-1, 1]) lines.ribbon([at(0.45 * s, -0.2), at(0.33 * s, -0.2), at(0.33 * s, 0.2), at(0.45 * s, 0.2)], w, 0.62, false)
    }
    // Sports courts are small, football fields are large and green.
    const [fields, courts] = [pitches.filter((p) => p.radius > 34), pitches.filter((p) => p.radius <= 34)]
    return { solids: [...blocks.values()].map((b) => b.solid.build()), shadows, water: flat(waterAreas(), 0.42), shore: flat(waterAreas().map((w) => ({ polygon: grown(outward(w.polygon), 2.2) })), 0.34), fields: flat(fields, 0.36), courts: flat(courts, 0.36), lines: lines.build() }
  }, [])
  useEffect(() => () => { for (const g of [...parts.solids, ...parts.shadows, parts.water, parts.shore, parts.fields, parts.courts, parts.lines]) g.dispose() }, [parts])
  return (
    <>
      {parts.solids.map((geometry, i) => (
        <mesh key={i} geometry={geometry} castShadow receiveShadow><meshStandardMaterial vertexColors map={facadeTexture()} roughness={0.85} /></mesh>
      ))}
      {parts.shadows.map((geometry, i) => (
        <mesh key={i} geometry={geometry} renderOrder={1}><meshBasicMaterial vertexColors transparent depthWrite={false} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} /></mesh>
      ))}
      <mesh geometry={parts.shore} receiveShadow><meshStandardMaterial color="#f0e8d8" roughness={1} /></mesh>
      <mesh geometry={parts.water}><meshStandardMaterial color="#8ecbf3" roughness={0.12} metalness={0.25} /></mesh>
      <mesh geometry={parts.fields} receiveShadow><meshStandardMaterial color="#93d29a" roughness={1} /></mesh>
      <mesh geometry={parts.courts} receiveShadow><meshStandardMaterial color="#e2a08c" roughness={1} /></mesh>
      <mesh geometry={parts.lines}><meshStandardMaterial color="#ffffff" roughness={1} /></mesh>
      <Hills />
    </>
  )
})

/** Low wooded hills far outside the mapped area. Illustrative. */
function Hills() {
  const items = useMemo(() => {
    const random = seeded(41)
    const { centreX, centreZ } = groundExtent()
    return Array.from({ length: 26 }, (_, i) => {
      const angle = (i / 26) * Math.PI * 2 + random() * 0.2
      const far = 2500 + random() * 900
      return { x: centreX + Math.cos(angle) * far, z: centreZ + Math.sin(angle) * far, w: 420 + random() * 480, h: 90 + random() * 150, colour: ['#9fcfae', '#aad6b4', '#96c7ab'][i % 3]! }
    })
  }, [])
  return <>{items.map((hill, i) => <mesh key={i} position={[hill.x, -8, hill.z]} scale={[hill.w, hill.h, hill.w * 0.8]}><sphereGeometry args={[1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={hill.colour} roughness={1} /></mesh>)}</>
}
