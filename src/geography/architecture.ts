import type { GroundPoint } from './groundShapes'
import type { BuildingMeshSpec } from './scene3d'
import { fitRectangle, grown, outward, rectangle, SolidMesh } from './solidMesh'

/**
 * Detailed miniature buildings, made from the mapped footprints. Materials and
 * features follow the written notes about each landmark (`ARCHITECTURE_STYLES`).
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
  fsktm: { wall: '#f8f6ff', base: '#dcd9ee', trim: '#ffffff', roof: '#c4536f', glass: '#86b3ea', accent: '#9268c8', roofKind: 'hip', bay: 3.8, window: 2.4, tall: 0.55, ledges: true },
  chancellery: { wall: '#fbfdff', base: '#d8e4f0', trim: '#ffffff', roof: '#e6eef7', glass: '#58bccb', accent: '#35a9ba', roofKind: 'flat', bay: 3, window: 2.1, tall: 0.72, ledges: false, fins: '#ffffff' },
  dtc: { wall: '#ddd9d2', base: '#c4bfb7', trim: '#e9e6e0', roof: '#cbc6be', glass: '#7f98b4', accent: '#b5afa6', roofKind: 'slab', bay: 5, window: 2.4, tall: 0.75, ledges: false, fins: '#e6e2db' },
  sports: { wall: '#f6f8fc', base: '#d6deec', trim: '#ffffff', roof: '#5b8fe0', glass: GLASS, accent: '#3f74c9', roofKind: 'vault', bay: 5, window: 3.4, tall: 0.5, ledges: false },
  hospital: { wall: '#f1f3f8', base: '#d5dae6', trim: '#ffffff', roof: '#d0586a', glass: GLASS, accent: '#c84b5e', roofKind: 'slab', bay: 3.6, window: 2.4, tall: 0.5, ledges: true },
  residential: { wall: '#fdf6e3', base: '#e6dcc3', trim: '#fffdf6', roof: '#8ea6cf', glass: '#93b6e2', accent: '#e8cf87', roofKind: 'hip', bay: 3.4, window: 1.7, tall: 0.5, ledges: true },
  'law-brick': { wall: '#dba58c', base: '#c08a72', trim: '#fbeee6', roof: '#b5654c', glass: '#9dbbdc', accent: '#fbeee6', roofKind: 'hip', bay: 3.6, window: 1.9, tall: 0.55, ledges: true },
  generic: { wall: '#f6f8fc', base: '#d8dfec', trim: '#ffffff', roof: '#c9d6ec', glass: GLASS, accent: '#7ea3dc', roofKind: 'flat', bay: 3.8, window: 2.2, tall: 0.5, ledges: true },
}
LOOKS['residential-sign'] = LOOKS.residential!

/** Below this floor area a footprint is a small service building without windows. */
const SMALL = 90

const areaOf = (o: GroundPoint[]) => Math.abs(o.reduce((sum, a, i) => { const b = o[(i + 1) % o.length]!; return sum + a.x * b.z - b.x * a.z }, 0)) / 2

export function buildingModel(spec: BuildingMeshSpec): BuildingModel {
  const look = LOOKS[spec.style] ?? LOOKS.generic!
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
  const storeys = Math.max(1, Math.round(height / 3.2))
  const storey = height / storeys
  walls.prism(grown(outline, 0.5), 0, 0.6, look.base)
  walls.prism(outline, 0, height, look.wall)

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
        const low = f * storey + (storey - tall) / 2 + 0.15
        const [p, q] = [at(middle - look.window / 2, 0.08), at(middle + look.window / 2, 0.08)]
        glass.quad([p.x, low, p.z], [q.x, low, q.z], [q.x, low + tall, q.z], [p.x, low + tall, p.z], look.glass)
        // A sill gives each window an edge that catches light.
        if (!look.fins) walls.box(at(middle, 0.18), u, look.window + 0.3, 0.36, low - 0.18, low, look.trim)
      }
    }
    if (look.fins) for (let k = 0; k <= count; k++) walls.box(at(start + k * look.bay, 0.35), u, 0.55, 0.7, 0.6, height, look.fins)
  })
  if (look.ledges) for (let f = 1; f < storeys; f++) walls.prism(grown(outline, 0.55), f * storey - 0.14, f * storey + 0.1, look.trim, look.trim, true)

  roof(walls, look, outline, fit, height, spec)
  if (spec.isLandmarkRepresentation || areaOf(outline) > 500) entrance(walls, glass, look, outline)
  features(walls, glass, look, spec, outline, fit)
  return { walls, glass }
}

function roof(walls: SolidMesh, look: Look, outline: GroundPoint[], fit: ReturnType<typeof fitRectangle>, height: number, spec: BuildingMeshSpec) {
  const square = fit.fill > 0.86
  const kind: Roof = look.roofKind === 'hip' && !square ? 'slab' : look.roofKind === 'vault' && !square ? 'slab' : look.roofKind
  // One curved roof marks the main FSKTM block, as in the notes about the landmark.
  if (spec.style === 'fsktm' && spec.isLandmarkRepresentation) {
    walls.prism(grown(outline, 0.9), height, height + 0.7, look.trim, look.trim, true)
    walls.vault(fit.at, fit.u, fit.length * 0.94, fit.width * 0.9, height + 0.7, Math.min(6.5, fit.width * 0.2), look.roof, look.trim, 16)
    return
  }
  if (kind === 'hip') {
    walls.prism(grown(outline, 0.7), height, height + 0.35, look.trim, look.trim, true)
    walls.hip(fit.at, fit.u, fit.length + 2.2, fit.width + 2.2, height + 0.35, Math.min(5.5, fit.width * 0.26), look.roof)
    return
  }
  if (kind === 'vault') {
    walls.prism(grown(outline, 0.6), height, height + 0.5, look.trim, look.trim, true)
    walls.vault(fit.at, fit.u, fit.length + 1.5, fit.width + 1.5, height + 0.5, Math.min(7, fit.width * 0.18), look.roof, look.trim)
    return
  }
  if (kind === 'slab') {
    const wide = spec.style === 'dtc' ? 3.4 : 1.3
    const deep = spec.style === 'dtc' ? 2.2 : 0.9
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
function entrance(walls: SolidMesh, glass: SolidMesh, look: Look, outline: GroundPoint[]) {
  let side = { l: 0, a: outline[0]!, b: outline[0]! }
  outline.forEach((a, i) => { const b = outline[(i + 1) % outline.length]!; const l = Math.hypot(b.x - a.x, b.z - a.z); if (l > side.l) side = { l, a, b } })
  if (side.l < 14) return
  const u = { x: (side.b.x - side.a.x) / side.l, z: (side.b.z - side.a.z) / side.l }
  const out = { x: -u.z, z: u.x }
  const at = (s: number, off: number) => ({ x: (side.a.x + side.b.x) / 2 + u.x * s + out.x * off, z: (side.a.z + side.b.z) / 2 + u.z * s + out.z * off })
  walls.box(at(0, 2.6), u, 12, 5.2, 3.7, 4.3, look.accent, look.trim)
  for (const s of [-5, 5]) walls.box(at(s, 4.6), u, 0.6, 0.6, 0, 3.7, look.trim)
  walls.box(at(0, 2.6), u, 13, 6.4, 0, 0.35, look.base, '#eef1f8')
  const [p, q] = [at(-3.6, 0.16), at(3.6, 0.16)]
  glass.quad([p.x, 0.4, p.z], [q.x, 0.4, q.z], [q.x, 3.5, q.z], [p.x, 3.5, p.z], look.glass)
}

function features(walls: SolidMesh, glass: SolidMesh, look: Look, spec: BuildingMeshSpec, outline: GroundPoint[], fit: ReturnType<typeof fitRectangle>) {
  const { at, u, length, width } = fit
  const v = { x: -u.z, z: u.x }
  const point = (l: number, w: number) => ({ x: at.x + u.x * l + v.x * w, z: at.z + u.z * l + v.z * w })
  if (spec.style === 'fsktm') {
    // Purple stair towers at the ends of the larger blocks.
    if (areaOf(outline) > 300 && fit.fill > 0.7) for (const end of spec.isLandmarkRepresentation ? [-1, 1] : [1]) {
      walls.box(point(end * (length / 2 + 0.6), 0), u, 3.4, Math.min(7, width * 0.4), 0, spec.height + 3, look.accent, look.trim)
    }
  }
  if (spec.style === 'chancellery' && spec.isLandmarkRepresentation) {
    // Low front building, turquoise bands, pointed arches and a crown.
    for (const f of [0.34, 0.67]) walls.prism(grown(outline, 0.95), spec.height * f - 0.9, spec.height * f + 0.9, look.accent, look.trim, true)
    walls.prism(grown(outline, -3), spec.height + 1.1, spec.height + 5, look.wall, look.trim)
    walls.prism(grown(outline, -2.4), spec.height + 5, spec.height + 5.8, look.accent, look.trim, true)
    for (const w of [1, -1]) for (let k = -3; k <= 3; k++) {
      const n = { x: v.x * w, z: v.z * w }
      const foot = point(k * 9, w * (width / 2 + 0.9))
      const side = { x: u.x * w, z: u.z * w }
      const p = (s: number, y: number): [number, number, number] => [foot.x - side.x * s + n.x * 0.4, y, foot.z - side.z * s + n.z * 0.4]
      glass.quad(p(-2.6, 0.7), p(2.6, 0.7), p(2.6, 6), p(-2.6, 6), look.glass)
      glass.triangle(p(-2.6, 6), p(2.6, 6), p(0, 9.6), look.glass)
    }
    walls.box(point(length / 2 - 9, 0), u, 7, 7, spec.height + 5.8, spec.height + 11, look.wall, look.trim)
    walls.box(point(length / 2 - 9, 0), u, 0.5, 0.5, spec.height + 11, spec.height + 19, look.trim)
  }
  if (spec.style === 'dtc' && spec.isLandmarkRepresentation) {
    // The higher hall above the wide roof, and columns under it.
    walls.box(point(0, 0), u, length * 0.5, width * 0.55, spec.height + 2.2, spec.height + 7, look.wall, look.roof)
    walls.box(point(0, 0), u, length * 0.54, width * 0.6, spec.height + 7, spec.height + 8.2, look.trim, look.roof)
    grown(outline, 2.6).forEach((p, i, all) => {
      const q = all[(i + 1) % all.length]!
      const l = Math.hypot(q.x - p.x, q.z - p.z)
      if (l < 9) return
      for (let s = 4; s < l - 2; s += 7) walls.box({ x: p.x + ((q.x - p.x) * s) / l, z: p.z + ((q.z - p.z) * s) / l }, u, 1.1, 1.1, 0, spec.height, look.trim)
    })
  }
  if (spec.style === 'hospital') {
    walls.box(point(0, 0), u, length * 0.6, width * 0.5, spec.height + 1.6, spec.height + 8, look.wall, look.trim)
    walls.box(point(0, 0), u, length * 0.64, width * 0.55, spec.height + 8, spec.height + 9, look.roof)
  }
}

/** Direction and middle of the UM Central interchange, beside the road and clear of it. */
export interface HubSpec { at: GroundPoint; u: GroundPoint; rows: number; length: number }

/**
 * UM Central: open bus shelters with blue curved roofs on blue and yellow
 * posts. The place is mapped, but the map has no outline of the shelters, so
 * their size and number are illustrative.
 */
export function hubModel({ at, u, rows, length }: HubSpec): BuildingModel {
  const walls = new SolidMesh()
  const glass = new SolidMesh()
  const v = { x: -u.z, z: u.x }
  const gap = 13
  walls.box(at, u, length + 10, rows * gap + 4, 0, 0.5, '#dfe6f4', '#eef2fa')
  for (let r = 0; r < rows; r++) {
    const w = (r - (rows - 1) / 2) * gap
    const row = { x: at.x + v.x * w, z: at.z + v.z * w }
    const along = (s: number, o = 0) => ({ x: row.x + u.x * s + v.x * o, z: row.z + u.z * s + v.z * o })
    walls.vault(row, u, length, 7.4, 5, 1.7, '#4b8ae6', '#ffffff', 10)
    walls.box(row, u, length, 7.6, 4.7, 5, '#ffffff')
    for (let s = -length / 2 + 3; s <= length / 2 - 2; s += 7) for (const o of [-2.6, 2.6]) walls.box(along(s, o), u, 0.45, 0.45, 0.5, 4.7, o > 0 ? '#f2c94c' : '#3f7be0')
    for (let s = -length / 2 + 6.5; s <= length / 2 - 5; s += 14) {
      walls.box(along(s), u, 4, 0.9, 0.5, 1, '#c7d3ea', '#ffffff')
      const [p, q] = [along(s - 2.4, 0.6), along(s + 2.4, 0.6)]
      glass.quad([p.x, 1.2, p.z], [q.x, 1.2, q.z], [q.x, 3.4, q.z], [p.x, 3.4, p.z], '#b9d6f7')
    }
    // A waiting bus between the rows.
    if (r < rows - 1) bus(walls, glass, along(r % 2 ? 9 : -10, gap / 2), u, r % 2 ? '#e8557a' : '#ffffff')
  }
  return { walls, glass }
}

function bus(walls: SolidMesh, glass: SolidMesh, at: GroundPoint, u: GroundPoint, colour: string) {
  walls.box(at, u, 11, 2.6, 0.95, 3.7, colour, '#ffffff')
  walls.box(at, u, 11.06, 2.66, 1.3, 1.7, '#3f7be0')
  glass.prism(rectangle(at, u, 10.4, 2.7), 2.05, 3.2, '#54709f')
  for (const s of [-3.4, 3.4]) walls.box({ x: at.x + u.x * s, z: at.z + u.z * s }, u, 1.1, 2.5, 0.5, 1.4, '#2a3145')
}
