import type { GroundPoint } from './groundShapes'
import type { BuildingMeshSpec } from './scene3d'
import { surroundingBuildings } from './surroundings'
import { snapToRoad } from './roadRouting'
import { fitRectangle, grown, outward, rectangle, SolidMesh } from './solidMesh'

/**
 * Detailed miniature buildings, made from the mapped footprints. Materials and
 * features follow the project owner's reference photos (2026-12-31) and the notes
 * in `ARCHITECTURE_STYLES`. The photos are not part of the repository.
 * Window spacing, storeys without a source and small roof parts are illustrative.
 */
export interface BuildingModel { walls: SolidMesh; glass: SolidMesh }

type Roof = 'flat' | 'hip' | 'vault' | 'slab'
interface Look {
  wall: string
  base: string
  trim: string
  roof: string
  glass: string
  accent: string
  roofKind: Roof
  /** Metres between windows, their width, and their share of the storey. */
  bay: number
  window: number
  tall: number
  /** Sun ledges at every storey. */
  ledges: boolean
  /** Upright fins between the windows. */
  fins?: string
}

const GLASS = '#8fb9ea'
const LOOKS: Record<string, Look> = {
  fsktm: { wall: '#faf8ff', base: '#d9d5e6', trim: '#e6e0f2', roof: '#cf6f66', glass: '#6f9ad2', accent: '#8e4fc6', roofKind: 'hip', bay: 3.8, window: 2.6, tall: 0.5, ledges: false },
  chancellery: { wall: '#fbfdff', base: '#d8e4f0', trim: '#ffffff', roof: '#6c7a99', glass: '#5cbcb8', accent: '#3a56b8', roofKind: 'flat', bay: 3, window: 2.1, tall: 0.72, ledges: false, fins: '#ffffff' },
  dtc: { wall: '#d3cdc3', base: '#bfb8ad', trim: '#ded9d0', roof: '#c5bfb4', glass: '#6f8299', accent: '#cfc9be', roofKind: 'slab', bay: 2.6, window: 1.7, tall: 0.62, ledges: true, fins: '#e2ddd4' },
  sports: { wall: '#f6f8fc', base: '#d6deec', trim: '#ffffff', roof: '#b9c5da', glass: GLASS, accent: '#5a86da', roofKind: 'vault', bay: 5, window: 3.4, tall: 0.5, ledges: false },
  hospital: { wall: '#f1f3f8', base: '#d5dae6', trim: '#ffffff', roof: '#4f80dc', glass: GLASS, accent: '#d9455c', roofKind: 'slab', bay: 3.6, window: 2.4, tall: 0.5, ledges: true },
  // KK10: cream walls, dark timber balconies and brown roofs.
  kk10: { wall: '#f6e6c4', base: '#dccaa4', trim: '#b87465', roof: '#a5705f', glass: '#8fa9cc', accent: '#b87465', roofKind: 'hip', bay: 3.4, window: 1.9, tall: 0.52, ledges: true },
  residential: { wall: '#fdf6e3', base: '#e6dcc3', trim: '#fffdf6', roof: '#6f97de', glass: '#93b6e2', accent: '#e8cf87', roofKind: 'hip', bay: 3.4, window: 1.7, tall: 0.5, ledges: true },
  'law-brick': { wall: '#dd9a80', base: '#c08a72', trim: '#fbeee6', roof: '#ad7462', glass: '#6fbfc0', accent: '#fbeee6', roofKind: 'hip', bay: 3.6, window: 1.9, tall: 0.55, ledges: true },
  generic: { wall: '#f6f8fc', base: '#d8dfec', trim: '#ffffff', roof: '#c9d6ec', glass: GLASS, accent: '#7ea3dc', roofKind: 'flat', bay: 3.8, window: 2.2, tall: 0.5, ledges: true },
}
LOOKS['residential-sign'] = LOOKS.residential!

/** Below this floor area a footprint is a small service building without windows. */
const SMALL = 90

const areaOf = (o: GroundPoint[]) => Math.abs(o.reduce((sum, a, i) => { const b = o[(i + 1) % o.length]!; return sum + a.x * b.z - b.x * a.z }, 0)) / 2

export function buildingModel(spec: BuildingMeshSpec): BuildingModel {
  const look = LOOKS[spec.landmarkId] ?? LOOKS[spec.style] ?? LOOKS.generic!
  const walls = new SolidMesh()
  const glass = new SolidMesh()
  const outline = outward(spec.polygon)
  const fit = fitRectangle(outline)
  const { height } = spec
  if (areaOf(outline) < SMALL) {
    const low = Math.min(height, 4)
    walls.prism(outline, 0, low, look.wall)
    walls.prism(grown(outline, 0.4), low, low + 0.4, look.trim, look.trim, true)
    return { walls, glass }
  }
  if (isWalkway(spec)) { walkway(walls, spec.landmarkId === 'kk10' ? { ...look, roof: '#58bfbd' } : look, fit); return { walls, glass } }
  if (spec.style === 'chancellery') { chancellery(walls, glass, look, outline, fit, height); return { walls, glass } }
  if (spec.style === 'hospital' && spec.isLandmarkRepresentation) { hospital(walls, glass, look, outline, fit); return { walls, glass } }
  const storeys = Math.max(1, Math.round(height / 3.2))
  const storey = height / storeys
  walls.prism(grown(outline, 0.5), 0, 0.6, look.base)
  walls.prism(outline, 0, height, look.wall)

  windows(walls, glass, look, outline, 0, height)
  if (look.ledges) for (let f = 1; f < storeys; f++) walls.prism(grown(outline, 0.55), f * storey - 0.14, f * storey + 0.1, look.trim, look.trim, true)

  roof(walls, look, outline, fit, height, spec)
  if (spec.isLandmarkRepresentation || areaOf(outline) > 500) entrance(walls, glass, look, outline, height, spec)
  features(walls, look, spec, outline, fit)
  return { walls, glass }
}

/** Rows of windows on every side of an outline. */
function windows(walls: SolidMesh, glass: SolidMesh, look: Look, outline: GroundPoint[], from: number, to: number) {
  const storeys = Math.max(1, Math.round((to - from) / 3.2))
  const storey = (to - from) / storeys
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length]!
    const l = Math.hypot(b.x - a.x, b.z - a.z)
    if (l < look.bay) return
    const u = { x: (b.x - a.x) / l, z: (b.z - a.z) / l }
    const out = { x: -u.z, z: u.x }
    const count = Math.floor((l - 0.8) / look.bay)
    const start = (l - count * look.bay) / 2
    const at = (s: number, off: number) => ({ x: a.x + u.x * s + out.x * off, z: a.z + u.z * s + out.z * off })
    for (let k = 0; k < count; k++) {
      const middle = start + (k + 0.5) * look.bay
      for (let f = 0; f < storeys; f++) {
        const tall = storey * look.tall
        const low = from + f * storey + (storey - tall) / 2 + 0.15
        const [p, q] = [at(middle - look.window / 2, 0.08), at(middle + look.window / 2, 0.08)]
        glass.quad([p.x, low, p.z], [q.x, low, q.z], [q.x, low + tall, q.z], [p.x, low + tall, p.z], look.glass)
        // A sill gives each window an edge that catches light.
        if (!look.fins) walls.box(at(middle, 0.18), u, look.window + 0.3, 0.36, low - 0.18, low, look.trim)
      }
    }
    if (look.fins) for (let k = 0; k <= count; k++) walls.box(at(start + k * look.bay, 0.35), u, 0.55, 0.7, from + 0.6, to, look.fins)
  })
}

function roof(walls: SolidMesh, look: Look, outline: GroundPoint[], fit: ReturnType<typeof fitRectangle>, height: number, spec: BuildingMeshSpec) {
  const square = fit.fill > 0.86
  const kind: Roof = look.roofKind === 'hip' && !square ? 'slab' : look.roofKind === 'vault' && !square ? 'slab' : look.roofKind
  if (spec.style === 'fsktm') {
    // The purple band under the roof, all the way round.
    walls.prism(grown(outline, 0.75), height - 0.5, height + 0.9, look.accent, look.trim, true)
    if (square) {
      const rise = Math.min(4.6, fit.width * 0.2)
      walls.hip(fit.at, fit.u, fit.length + 1, fit.width + 1, height + 0.9, rise, look.roof)
      // A raised lantern on the ridge.
      walls.box(fit.at, fit.u, Math.max(3, fit.length - fit.width * 0.75), 2.2, height + rise * 0.8, height + 1.3 + rise, look.trim)
      walls.gable(fit.at, fit.u, Math.max(4, fit.length - fit.width * 0.75 + 1), 3.2, height + 1.3 + rise, 0.8, look.roof, look.trim)
    } else {
      // Curved and stepped wings: the red roof rises in two low steps along the shape.
      walls.prism(grown(outline, 0.2), height + 0.9, height + 1.4, look.roof)
      walls.prism(grown(outline, -1.7), height + 1.4, height + 2.1, '#da8077')
    }
    return
  }
  if (kind === 'hip') {
    walls.prism(grown(outline, 0.7), height, height + 0.35, look.trim, look.trim, true)
    walls.hip(fit.at, fit.u, fit.length + 2.2, fit.width + 2.2, height + 0.35, Math.min(5.5, fit.width * 0.26), look.roof)
    return
  }
  if (kind === 'vault') {
    // A deep blue metal edge around a gently curved grey roof.
    walls.prism(grown(outline, 0.8), height - 1.4, height + 0.6, look.accent, look.trim, true)
    walls.vault(fit.at, fit.u, fit.length, fit.width, height + 0.6, Math.min(3.6, fit.width * 0.09), look.roof, look.trim)
    return
  }
  if (kind === 'slab') {
    const wide = spec.style === 'dtc' ? 3.4 : 1.3
    const deep = spec.style === 'dtc' ? 3 : 0.9
    walls.prism(grown(outline, wide), height, height + deep, spec.style === 'dtc' ? look.trim : look.roof, look.roof, true)
    walls.prism(grown(outline, -1.6), height + deep, height + deep + 0.7, look.trim, look.roof)
    return
  }
  // Flat roof with a rim and a few service boxes.
  walls.prism(grown(outline, 0.4), height, height + 1.1, look.trim, look.trim)
  walls.cap(grown(outline, -0.5), height + 1.12, look.roof)
  for (const s of [-0.25, 0.2]) walls.box({ x: fit.at.x + fit.u.x * fit.length * s, z: fit.at.z + fit.u.z * fit.length * s }, fit.u, Math.min(8, fit.length * 0.12), Math.min(5, fit.width * 0.3), height + 1.1, height + 3.2, look.wall, look.trim)
}

/** A canopy, columns and doors in the middle of the longest side. */
function entrance(walls: SolidMesh, glass: SolidMesh, look: Look, outline: GroundPoint[], height: number, spec: BuildingMeshSpec) {
  let side = { l: 0, a: outline[0]!, b: outline[0]! }
  outline.forEach((a, i) => { const b = outline[(i + 1) % outline.length]!; const l = Math.hypot(b.x - a.x, b.z - a.z); if (l > side.l) side = { l, a, b } })
  if (side.l < 14) return
  const u = { x: (side.b.x - side.a.x) / side.l, z: (side.b.z - side.a.z) / side.l }
  const out = { x: -u.z, z: u.x }
  const at = (s: number, off: number) => ({ x: (side.a.x + side.b.x) / 2 + u.x * s + out.x * off, z: (side.a.z + side.b.z) / 2 + u.z * s + out.z * off })
  if (spec.style === 'fsktm') {
    // A glazed bay in a purple frame under a small gable, and a curved canopy.
    walls.box(at(0, 0.7), u, 11, 1.6, 0, height + 1.4, look.accent, look.trim)
    walls.gable(at(0, -1.5), out, 7, 12.4, height + 1.4, 2.6, look.roof, look.wall)
    for (let k = 0; k < 4; k++) for (let f = 0; f < 4; f++) {
      const [w, h] = [2.1, (height - 4.6) / 4]
      const [p, q] = [at(-4.6 + k * 2.36, 1.58), at(-4.6 + k * 2.36 + w, 1.58)]
      glass.quad([p.x, 4.4 + f * h, p.z], [q.x, 4.4 + f * h, q.z], [q.x, 4.2 + (f + 1) * h, q.z], [p.x, 4.2 + (f + 1) * h, p.z], look.glass)
    }
    walls.vault(at(0, 4), u, 15, 5.4, 3.5, 0.8, '#dfe8f6', '#ffffff', 8)
    for (const s of [-6.6, 6.6]) walls.box(at(s, 6.2), u, 0.5, 0.5, 0, 3.6, look.accent)
    walls.box(at(0, 4), u, 13, 6, 0, 0.35, '#c9777f', '#d99a9f')
    return
  }
  if (spec.style === 'law-brick') {
    // A tiled porch on brick columns.
    walls.box(at(0, 6), u, 14, 10, 4.6, 5.3, look.trim)
    walls.hip(at(0, 6), u, 16, 12, 5.3, 3.2, look.roof)
    for (const s of [-5.8, 5.8]) for (const o of [2.4, 9.8]) walls.box(at(s, o), u, 1.5, 1.5, 0, 4.6, look.wall)
    walls.box(at(0, 6), u, 15, 11, 0, 0.35, look.base, '#eac9b8')
    return
  }
  walls.box(at(0, 2.6), u, 12, 5.2, 3.7, 4.3, look.accent, look.trim)
  for (const s of [-5, 5]) walls.box(at(s, 4.6), u, 0.6, 0.6, 0, 3.7, look.trim)
  walls.box(at(0, 2.6), u, 13, 6.4, 0, 0.35, look.base, '#eef1f8')
  const [p, q] = [at(-3.6, 0.16), at(3.6, 0.16)]
  glass.quad([p.x, 0.4, p.z], [q.x, 0.4, q.z], [q.x, 3.5, q.z], [p.x, 3.5, p.z], look.glass)
}

const nearOutline = (p: GroundPoint, outline: GroundPoint[], reach: number) => outline.some((a, i) => {
  const b = outline[(i + 1) % outline.length]!
  const l = (b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1
  const t = Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / l))
  return Math.hypot(a.x + (b.x - a.x) * t - p.x, a.z + (b.z - a.z) * t - p.z) < reach
})

function features(walls: SolidMesh, look: Look, spec: BuildingMeshSpec, outline: GroundPoint[], fit: ReturnType<typeof fitRectangle>) {
  const { at, u, length, width } = fit
  const v = { x: -u.z, z: u.x }
  const point = (l: number, w: number) => ({ x: at.x + u.x * l + v.x * w, z: at.z + u.z * l + v.z * w })
  if (spec.style === 'fsktm') {
    // Purple pilasters at real corners. A curved wall has none.
    outline.forEach((p, i) => {
      const [a, b] = [outline[(i + outline.length - 1) % outline.length]!, outline[(i + 1) % outline.length]!]
      const bend = Math.abs(Math.atan2((p.x - a.x) * (b.z - p.z) - (p.z - a.z) * (b.x - p.x), (p.x - a.x) * (b.x - p.x) + (p.z - a.z) * (b.z - p.z)))
      if (bend > 1) walls.box(p, u, 1.2, 1.2, 0, spec.height, look.accent)
    })
    walls.prism(grown(outline, 0.18), spec.height * 0.64, spec.height * 0.64 + 0.42, look.accent, look.accent, true)
  }
  if (spec.landmarkId === 'kk10' && length > 30 && spec.height > 10) {
    // Timber balconies with posts and rails along both long sides, and open stairs at the ends.
    const storeys = Math.round(spec.height / 3.2)
    for (const side of [-1, 1]) for (let l = -length / 2 + 3; l <= length / 2 - 3; l += 3.4) {
      const p = point(l, side * (width / 2 + 0.5))
      if (!nearOutline(p, outline, 1.4)) continue
      walls.box(p, u, 0.3, 0.3, 0, spec.height, '#8d5a4d')
      for (let f = 1; f < storeys; f++) walls.box(point(l + 1.7, side * (width / 2 + 0.55)), u, 3.2, 0.14, f * 3.2 + 0.1, f * 3.2 + 1, '#a5695a')
    }
  }
  if (spec.style === 'dtc' && spec.isLandmarkRepresentation) {
    // The higher hall above the wide roof, and columns under it.
    walls.box(point(0, 0), u, length * 0.5, width * 0.55, spec.height + 2.2, spec.height + 7, look.wall, look.roof)
    walls.box(point(0, 0), u, length * 0.54, width * 0.6, spec.height + 7, spec.height + 8.2, look.trim, look.roof)
    // Round concrete stair towers, steps and a wide entrance canopy.
    for (const [l, w] of [[-0.5, 0.36], [0.5, 0.36], [-0.5, -0.36], [0.5, -0.36]] as const) walls.drum(point(length * l, width * w), 4.6, 0, spec.height + 4.4, look.trim, look.roof)
    for (const s of [0, 1, 2]) walls.prism(grown(outline, 7.5 - s * 1.6), 0, 0.35 + s * 0.35, look.base, '#d9d4ca')
    grown(outline, 2.6).forEach((p, i, all) => {
      const q = all[(i + 1) % all.length]!
      const l = Math.hypot(q.x - p.x, q.z - p.z)
      if (l < 9) return
      for (let s = 4; s < l - 2; s += 7) walls.box({ x: p.x + ((q.x - p.x) * s) / l, z: p.z + ((q.z - p.z) * s) / l }, u, 1.1, 1.1, 0, spec.height, look.trim)
    })
  }
}

/** A covered walkway: posts and a low roof, open at the sides. */
/** A long narrow outline is a covered way on posts, open at the sides. */
export function isWalkway(spec: BuildingMeshSpec): boolean {
  const outline = outward(spec.polygon)
  const fit = fitRectangle(outline)
  return areaOf(outline) >= SMALL && fit.width < 6.5 && fit.length > 14
}

function walkway(walls: SolidMesh, look: Look, { at, u, length, width }: ReturnType<typeof fitRectangle>) {
  walls.box(at, u, length, width, 0, 0.08, look.base, '#e9cfc9')
  walls.gable(at, u, length, width + 0.8, 3.1, 0.9, look.roof, look.trim)
  const v = { x: -u.z, z: u.x }
  for (let s = -length / 2 + 0.6; s <= length / 2; s += 4.5) for (const w of [-0.42, 0.42]) {
    const post = { x: at.x + u.x * s + v.x * width * w, z: at.z + u.z * s + v.z * width * w }
    // No post stands on a driveway that passes below.
    if ((snapToRoad({ x: post.x, y: -post.z })?.offset ?? 99) > 3) walls.box(post, u, 0.28, 0.28, 0.08, 3.1, '#8a93ad')
  }
}

/** Places on one long side of a rectangle: metres along it, metres out of it, and height. */
function face({ at, u, width }: ReturnType<typeof fitRectangle>, side: 1 | -1) {
  const n = { x: -u.z * side, z: u.x * side }
  // Along runs to the right for someone who looks at this side.
  const r = { x: n.z, z: -n.x }
  const out = (s: number, o: number) => ({ x: at.x + r.x * s + n.x * (width / 2 + o), z: at.z + r.z * s + n.z * (width / 2 + o) })
  return { r, out, p: (s: number, y: number, o: number): [number, number, number] => { const g = out(s, o); return [g.x, y, g.z] } }
}

/** Chancellery: window bands on the lake side, the great arch on the entrance side. */
function chancellery(walls: SolidMesh, glass: SolidMesh, look: Look, outline: GroundPoint[], fit: ReturnType<typeof fitRectangle>, height: number) {
  walls.prism(grown(outline, 0.5), 0, 0.6, look.base)
  walls.prism(outline, 0, height, look.wall)
  for (let f = 1; f < 5; f++) walls.prism(grown(outline, 0.06), (height * f) / 5 - 0.08, (height * f) / 5 + 0.08, look.base)
  walls.prism(grown(outline, 0.5), height, height + 1, look.trim, look.trim, true)
  walls.hip(fit.at, fit.u, fit.length - 1, fit.width - 1, height + 1, 3.4, look.roof)
  const storey = height / 10
  // Lake side.
  const lake = face(fit, LAKE_SIDE)
  const half = fit.length * 0.33
  for (let f = 1; f < 9; f++) {
    const [low, high] = [f * storey + 0.7, f * storey + storey - 0.5]
    // Three storeys near the top have open balconies in the middle.
    const parts = f > 5 ? [[-half, -half * 0.62, look.glass], [-half * 0.6, half * 0.6, '#51607f'], [half * 0.62, half, look.glass]] as const : [[-half, half, look.glass]] as const
    for (const [a, b, colour] of parts) glass.quad(lake.p(a, low, 0.12), lake.p(b, low, 0.12), lake.p(b, high, 0.12), lake.p(a, high, 0.12), colour)
    for (let s = -half; s <= half + 0.1; s += (half * 2) / 18) walls.box(lake.out(s, 0.14), lake.r, 0.2, 0.3, low, high, look.trim)
  }
  walls.box(lake.out(-half * 0.45, 3), lake.r, 26, 7, 0, 7.6, look.wall, look.trim)
  glass.quad(lake.p(-half * 0.45 - 12, 0.9, 6.62), lake.p(-half * 0.45 + 12, 0.9, 6.62), lake.p(-half * 0.45 + 12, 6.8, 6.62), lake.p(-half * 0.45 - 12, 6.8, 6.62), look.glass)
  // Entrance side: a pointed arch in a blue frame, with a white lattice around it.
  const front = face(fit, LAKE_SIDE === 1 ? -1 : 1)
  const wide = Math.min(19, fit.length * 0.25)
  const [foot, spring, tip, top] = [1, height * 0.42, height * 0.86, height * 0.94]
  const arch = (s: number) => spring + (tip - spring) * (1 - Math.abs(s / wide) ** 1.75)
  const steps = 32
  const at = (i: number) => -wide + (i / steps) * wide * 2
  for (let i = 0; i < steps; i++) {
    const [a, b] = [at(i), at(i + 1)]
    glass.quad(front.p(a, foot, 0.12), front.p(b, foot, 0.12), front.p(b, arch(b), 0.12), front.p(a, arch(a), 0.12), look.glass)
    walls.beam(front.p(a, arch(a), 0.5), front.p(b, arch(b), 0.5), 0.9, look.accent)
    // Lattice cells above the arch.
    for (let y = spring; y < top; y += 1.15) if (y > Math.max(arch(a), arch(b)) + 0.2) walls.quad(front.p(a, y, 0.3), front.p(b, y, 0.3), front.p(b, y + 1.15, 0.3), front.p(a, y + 1.15, 0.3), (i + Math.round(y / 1.15)) % 2 ? '#ffffff' : '#a9bdea')
  }
  for (const s of [-wide, wide]) walls.beam(front.p(s, spring, 0.5), front.p(s, top + 0.4, 0.5), 0.9, look.accent)
  walls.beam(front.p(-wide, top + 0.4, 0.5), front.p(wide, top + 0.4, 0.5), 0.9, look.accent)
  for (let f = 1; f < 9; f++) {
    // Floors behind the glass end where the arch closes.
    const y = f * storey
    const reach = y <= spring ? wide : wide * Math.max(0, 1 - (y - spring) / (tip - spring)) ** (1 / 1.75)
    if (reach > 1.5) walls.box(front.out(0, 0.2), front.r, reach * 2 - 0.6, 0.4, y - 0.22, y + 0.22, '#f3d98a')
  }
  // Glass canopy over the entrance.
  walls.box(front.out(0, 5), front.r, 24, 10, 0, 0.4, look.base, '#eef1f8')
  glass.box(front.out(0, 5), front.r, 22, 9, 4.6, 4.9, '#a5dcd8')
  for (const s of [-10, -3.4, 3.4, 10]) walls.box(front.out(s, 8.8), front.r, 0.4, 0.4, 0.4, 4.6, look.trim)
}

/** The side of the Chancellery that faces the lake. */
const LAKE_SIDE: 1 | -1 = 1

/** Direction that the great arch of the Chancellery faces, in degrees from x towards +z. */
export function archBearing(spec: BuildingMeshSpec): number {
  const { u } = fitRectangle(outward(spec.polygon))
  return (Math.atan2(-u.x * LAKE_SIDE, u.z * LAKE_SIDE) * 180) / Math.PI
}

/** PPUM: a low base with blue roofs, the long ward block and the newer tower with its red wings. */
function hospital(walls: SolidMesh, glass: SolidMesh, look: Look, outline: GroundPoint[], fit: ReturnType<typeof fitRectangle>) {
  const { at, u, length, width } = fit
  const v = { x: -u.z, z: u.x }
  const point = (l: number, w: number) => ({ x: at.x + u.x * l + v.x * w, z: at.z + u.z * l + v.z * w })
  walls.prism(grown(outline, 0.5), 0, 0.6, look.base)
  walls.prism(outline, 0, 10, look.wall)
  windows(walls, glass, look, outline, 0, 10)
  walls.prism(grown(outline, 0.6), 10, 10.8, look.trim, '#dfe5f0', true)
  walls.hip(point(length * 0.12, width * 0.05), u, length * 0.6, 14, 10.8, 3, look.roof)
  // Ward block: a concrete frame with pale yellow panels.
  const ward = rectangle(point(0, -width * 0.26), u, length * 0.8, 15)
  walls.prism(ward, 10.8, 42, '#f4e7bd', look.trim)
  windows(walls, glass, { ...look, bay: 4, window: 2.9, tall: 0.42, fins: '#dfe4ec' }, ward, 10.8, 42)
  for (let y = 14; y < 42; y += 3.12) walls.prism(grown(ward, 0.75), y - 0.2, y + 0.2, '#e8ecf3', '#e8ecf3', true)
  walls.prism(grown(ward, 1.5), 42, 43.6, look.wall, '#cdd6e6', true)
  // Tower.
  const middle = point(length * 0.2, width * 0.28)
  const tower = rectangle(middle, u, 34, 22)
  walls.prism(tower, 10.8, 30, '#66728f')
  walls.prism(tower, 30, 40, look.wall, look.trim)
  windows(walls, glass, { ...look, bay: 3.2, window: 2.8, tall: 0.6 }, tower, 30, 40)
  walls.box(middle, u, 5, 23.4, 10.8, 46, look.accent)
  for (const s of [-1, 1]) {
    const p = (l: number, w: number, y: number): [number, number, number] => { const g = { x: middle.x + u.x * l * s + v.x * w, z: middle.z + u.z * l * s + v.z * w }; return [g.x, y, g.z] }
    // Wings that rise away from the middle.
    const wing = [p(2, -13, 43), p(21, -13, 48), p(21, 13, 48), p(2, 13, 43)] as const
    for (const lift of [0, 1]) {
      const [a, b, c, d] = wing.map(([x, y, z]): [number, number, number] => [x, y + lift, z]) as [[number, number, number], [number, number, number], [number, number, number], [number, number, number]]
      if ((s > 0) === (lift === 1)) walls.quad(d, c, b, a, look.accent)
      else walls.quad(a, b, c, d, look.accent)
    }
    walls.beam(p(21, -13, 48.5), p(21, 13, 48.5), 1, look.accent)
    for (const w of [-9, 9]) walls.beam(p(14, w, 40), p(19, w, 47.6), 0.5, '#dfe5f0')
  }
}

/** The paved strip of the UM Central interchange, between two roads. */
export interface HubSpec { at: GroundPoint; u: GroundPoint; length: number; width: number }

/**
 * UM Central: open bus shelters with blue curved roofs on leaning blue and
 * yellow posts. The three shelter outlines are mapped. Their height, posts,
 * benches, sign, crossings and the waiting buses are illustrative.
 */
export function hubModel({ at, u, length, width }: HubSpec, shelters: GroundPoint[][] = surroundingBuildings().filter((b) => b.kind === 'bus-shelter').map((b) => b.polygon)): BuildingModel {
  const walls = new SolidMesh()
  const glass = new SolidMesh()
  const v = { x: -u.z, z: u.x }
  const strip = (s: number, o: number) => ({ x: at.x + u.x * s + v.x * o, z: at.z + u.z * s + v.z * o })
  walls.box(at, u, length, width, 0, 1.05, '#d9d3e2', '#eec9c0')
  // Paler bands in the brick paving.
  for (let s = -length / 2 + 2; s < length / 2; s += 4) walls.box(strip(s, 0), u, 0.5, width - 0.6, 1, 1.1, '#f6e4dd')
  for (const outline of shelters) {
    const fit = fitRectangle(outward(outline))
    const along = (s: number, o = 0) => ({ x: fit.at.x + fit.u.x * s - fit.u.z * o, z: fit.at.z + fit.u.z * s + fit.u.x * o })
    const spot = (l: number, o: number, y: number): [number, number, number] => { const g = along(l, o); return [g.x, y, g.z] }
    const half = fit.length / 2
    const [reach, eaves] = [fit.width / 2 + 0.9, 4.6]
    // Roof: a thin blue shell with a pale underside and raised seams.
    walls.vault(fit.at, fit.u, fit.length + 1.6, reach * 2, eaves, 1.35, '#3f8be8', '#ffffff', 12)
    for (let s = -half - 0.6; s <= half + 0.7; s += 1.55) for (let i = 0; i < 6; i++) {
      const p = (k: number): [number, number, number] => { const t = Math.PI * (k / 6); return spot(s, Math.cos(t) * reach, eaves + 0.05 + Math.sin(t) * 1.35) }
      walls.beam(p(i), p(i + 1), 0.13, '#2f6fd0')
    }
    for (let s = -half + 0.8; s <= half - 0.4; s += 2.9) {
      walls.beam(spot(s - 0.7, 0.25, 1), spot(s + 0.7, reach - 0.35, eaves + 0.15), 0.42, '#2f55c4')
      walls.beam(spot(s, 0.1, 1.4), spot(s + 0.5, -reach + 0.35, eaves + 0.15), 0.3, '#f6c63f')
    }
    for (const o of [-reach, reach]) walls.beam(spot(-half - 0.8, o, eaves), spot(half + 0.8, o, eaves), 0.32, '#2f55c4')
    for (let s = -half + 2.2; s <= half - 1.6; s += 4.4) {
      walls.box(along(s, -0.6), fit.u, 2.6, 0.6, 1.4, 1.62, '#b97b5c', '#d79b78')
      for (const e of [-1, 1]) walls.box(along(s + e, -0.6), fit.u, 0.14, 0.5, 1.05, 1.4, '#7c88a8')
    }
    // Rails beside the road, and a route map.
    for (let s = -half; s < half - 0.5; s += 2.2) { walls.beam(spot(s, reach - 0.4, 1.05), spot(s, reach - 0.4, 2), 0.09, '#aeb9d2'); walls.beam(spot(s, reach - 0.4, 2), spot(s + 1.7, reach - 0.4, 2), 0.09, '#cfd7e8') }
    walls.box(along(half - 0.6, -1.2), { x: -fit.u.z, z: fit.u.x }, 1.3, 0.12, 1.5, 3.1, '#ffffff')
    walls.box(along(half - 0.72, -1.2), { x: -fit.u.z, z: fit.u.x }, 1.3, 0.05, 2.75, 3.12, '#2f55c4')
  }
  // White arrow sign and bollards, as at the real stop.
  walls.box(strip(length / 2 - 1.6, 3), u, 0.24, 0.24, 1, 5.4, '#ffffff')
  walls.box(strip(length / 2 - 1.6, 3), u, 1.3, 0.2, 5.2, 6.3, '#ffffff')
  for (const s of [-length / 2 + 0.8, length / 2 - 0.8]) for (const o of [-3.2, -1.1, 1.1, 3.2]) { walls.drum(strip(s, o), 0.2, 1, 1.9, '#f4f6fb'); walls.drum(strip(s, o), 0.22, 1.45, 1.7, '#f6c63f') }
  bus(walls, glass, strip(9, width / 2 + 2.1), u, '#fdf4dc')
  bus(walls, glass, strip(-13, width / 2 + 2.1), u, '#ffffff', '#2f7fd6')
  return { walls, glass }
}

function bus(walls: SolidMesh, glass: SolidMesh, at: GroundPoint, u: GroundPoint, colour: string, stripe = '#5b55b5') {
  walls.box(at, u, 11, 2.6, 0.95, 3.7, colour, '#ffffff')
  walls.box(at, u, 11.06, 2.66, 0.95, 1.5, stripe)
  walls.box(at, u, 11.06, 2.66, 3.25, 3.72, '#f2a765', '#ffffff')
  walls.box(at, u, 5, 1.6, 3.7, 4.05, '#e4e9f4', '#ffffff')
  glass.prism(rectangle(at, u, 10.4, 2.7), 2.05, 3.2, '#54709f')
  for (const s of [-3.4, 3.4]) walls.box({ x: at.x + u.x * s, z: at.z + u.z * s }, u, 1.1, 2.5, 0.5, 1.4, '#2a3145')
}
