import type { GroundPoint } from './groundShapes'
import data from './data/surroundings.json' with { type: 'json' }

/**
 * The rest of the mapped campus and its neighbourhood, so no part of the
 * picture is empty. Outlines come from Overture Maps (OpenStreetMap
 * contributors, Google and Microsoft, ODbL). Heights without a mapped number of
 * floors, colours, windows and roofs are illustrative, and these buildings
 * are not landmarks: they cannot be selected and carry no parking data.
 * Made by tools/geography/build_surroundings.py.
 */
export type SurroundingKind = 'house' | 'block' | 'campus' | 'open-roof' | 'fsktm' | 'bus-shelter'
const KINDS: SurroundingKind[] = ['house', 'block', 'campus', 'open-roof', 'fsktm', 'bus-shelter']

export interface SurroundingBuilding { index: number; kind: SurroundingKind; floors: number; floorsMapped: boolean; polygon: GroundPoint[]; centre: GroundPoint; radius: number }
export interface SurroundingArea { polygon: GroundPoint[]; centre: GroundPoint; radius: number }

/** Map metres run east and north. The scene runs east and south. */
function area(flat: number[], unit: number): SurroundingArea {
  const polygon: GroundPoint[] = []
  for (let i = 0; i < flat.length; i += 2) polygon.push({ x: flat[i]! / unit, z: -flat[i + 1]! / unit })
  const centre = { x: polygon.reduce((s, p) => s + p.x, 0) / polygon.length, z: polygon.reduce((s, p) => s + p.z, 0) / polygon.length }
  return { polygon, centre, radius: Math.max(...polygon.map((p) => Math.hypot(p.x - centre.x, p.z - centre.z))) }
}

let buildings: SurroundingBuilding[] | null = null
export function surroundingBuildings(): SurroundingBuilding[] {
  buildings ??= (data.buildings as [number, number, number, number[]][]).map(([kind, floors, mapped, flat], index) => ({ index, kind: KINDS[kind]!, floors, floorsMapped: mapped === 1, ...area(flat, 10) }))
  return buildings
}

let lakes: SurroundingArea[] | null = null
export const waterAreas = (): SurroundingArea[] => (lakes ??= (data.water as number[][]).map((flat) => area(flat, 1)))
let fields: SurroundingArea[] | null = null
export const pitchAreas = (): SurroundingArea[] => (fields ??= (data.pitches as number[][]).map((flat) => area(flat, 1)))

let forest: SurroundingArea[] | null = null
/** Mapped woods and scrub. */
export const woodAreas = (): SurroundingArea[] => (forest ??= (data.woods as number[][]).map((flat) => area(flat, 1)))
/** The few single trees that are mapped. */
export const mappedTrees = (): GroundPoint[] => (data.trees as number[]).flatMap((v, i, all) => (i % 2 === 0 ? [{ x: v, z: -all[i + 1]! }] : []))
export const inWoods = (p: GroundPoint): boolean => woodAreas().some((w) => Math.hypot(p.x - w.centre.x, p.z - w.centre.z) < w.radius && within(p, w.polygon, 0))

const CELL = 60
let grid: Map<string, SurroundingArea[]> | null = null

/** Everything of the surroundings that reaches a square of 60 metres. */
function near(x: number, z: number): SurroundingArea[] {
  if (!grid) {
    grid = new Map()
    for (const item of [...surroundingBuildings(), ...waterAreas(), ...pitchAreas()]) {
      const r = item.radius + 8
      for (let i = Math.floor((item.centre.x - r) / CELL); i <= (item.centre.x + r) / CELL; i++) for (let j = Math.floor((item.centre.z - r) / CELL); j <= (item.centre.z + r) / CELL; j++) {
        const id = `${i},${j}`
        const list = grid.get(id)
        if (list) list.push(item)
        else grid.set(id, [item])
      }
    }
  }
  return grid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []
}

/** Whether a point lies on, or within `keep` metres (at most 8) of, a building, lake or sports field around the campus. */
export function inSurroundings(p: GroundPoint, keep = 0): boolean {
  return near(p.x, p.z).some((item) => Math.hypot(p.x - item.centre.x, p.z - item.centre.z) < item.radius + keep && within(p, item.polygon, keep))
}

function within(p: GroundPoint, polygon: GroundPoint[], keep: number): boolean {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]!
    const b = polygon[j]!
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) inside = !inside
    if (keep > 0) {
      const l = (b.x - a.x) ** 2 + (b.z - a.z) ** 2
      const t = l === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / l))
      if (Math.hypot(a.x + (b.x - a.x) * t - p.x, a.z + (b.z - a.z) * t - p.z) < keep) return true
    }
  }
  return inside
}
