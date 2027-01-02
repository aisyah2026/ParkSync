import { evenPoints } from './groundShapes'
import { geoNetwork } from './geographicSelectors'
import { isRoad } from './roadRouting'
import { pointAt, type JourneyLeg } from './demoVehicle'

/**
 * Directions for a drawn route, worked out from its own geometry: the next
 * turn at a mapped junction and the metres to it. Illustrative, not
 * live navigation.
 */
export interface Turn { at: number; way: 'left' | 'right' }

const known = new WeakMap<JourneyLeg, Turn[]>()
/** A turn is announced from this many degrees. */
const TURN = 33

export function turnsOf(leg: JourneyLeg): Turn[] {
  if (known.has(leg)) return known.get(leg)!
  const step = 3
  const line = evenPoints(leg.path, step)
  const unit = leg.lengthM / (line.length - 1)
  const roads = new Map<string, number>()
  for (const edge of geoNetwork.edges) if (isRoad(edge)) for (const id of [edge.from, edge.to]) roads.set(id, (roads.get(id) ?? 0) + 1)
  const junctions = geoNetwork.nodes.filter((n) => (roads.get(n.id) ?? 0) > 2).map((n) => ({ x: n.local.x, z: -n.local.y }))
  const turns: Turn[] = []
  const heading = (i: number, j: number) => Math.atan2(line[j]!.z - line[i]!.z, line[j]!.x - line[i]!.x)
  for (const node of junctions) {
    let near = -1
    let best = 6
    line.forEach((p, i) => { const d = Math.hypot(p.x - node.x, p.z - node.z); if (d < best) { best = d; near = i } })
    if (near < 4 || near > line.length - 5) continue
    const bend = ((((heading(near + 1, near + 4) - heading(near - 4, near - 1)) * 180) / Math.PI + 540) % 360) - 180
    if (Math.abs(bend) >= TURN) turns.push({ at: near * unit, way: bend > 0 ? 'right' : 'left' })
  }
  turns.sort((a, b) => a.at - b.at)
  const apart = turns.filter((t, i) => i === 0 || t.at - turns[i - 1]!.at > 25)
  known.set(leg, apart)
  return apart
}

export interface Guidance {
  manoeuvre: 'left' | 'right' | 'straight' | 'arrive'
  text: string
  detail: string
  /** Metres to that move. */
  metres: number
}

/** The side on which the way in leaves the road. */
function gateSide(leg: JourneyLeg, gate: number): 'left' | 'right' {
  const at = (metres: number) => pointAt(leg.path, metres / leg.lengthM)
  const [a, b, c] = [at(gate - 14), at(gate - 4), at(gate + 10)]
  return (b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x) > 0 ? 'right' : 'left'
}

export function guidanceAt(leg: JourneyLeg, share: number, mode: 'driving' | 'walking', place: string): Guidance {
  const done = share * leg.lengthM
  const next = turnsOf(leg).find((t) => t.at > done + 4)
  const gate = leg.lengthM - (mode === 'driving' ? leg.offRoadM ?? 0 : 30)
  if (next && next.at < gate - 5) return { manoeuvre: next.way, text: `Turn ${next.way}`, detail: `Then keep going towards ${place}`, metres: next.at - done }
  if (done < gate - 4) return mode === 'driving'
    ? { manoeuvre: gate - done > 220 ? 'straight' : gateSide(leg, gate), text: gate - done > 220 ? 'Follow the road' : `Enter ${place}`, detail: gate - done > 220 ? `Towards ${place}` : 'The entrance is ahead', metres: gate - done }
    : { manoeuvre: 'straight', text: 'Follow the footpath', detail: `Towards ${place}`, metres: gate - done }
  return { manoeuvre: 'arrive', text: mode === 'driving' ? 'Your space is ahead' : 'Entrance ahead', detail: place, metres: Math.max(0, leg.lengthM - done) }
}
