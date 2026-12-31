import { geoNetwork } from './geographicSelectors'
import type { GeoNetworkEdge } from './networkTypes'

/**
 * Shortest driving routes on the mapped road network. Positions snap to the
 * nearest point along a road, not to a road end, and only to roads that belong
 * to the main connected network. Every route is therefore one continuous line
 * along mapped roads, or null. There is no straight-line fallback.
 */

export interface Point { x: number; y: number }

export interface RoadSnap {
  readonly edge: GeoNetworkEdge
  readonly point: Point
  /** Metres from the start of the edge to the snapped point. */
  readonly along: number
  /** Metres from the requested position to the road. */
  readonly offset: number
}

export interface RoadRoute {
  readonly path: Point[]
  readonly edgeIds: string[]
  readonly lengthM: number
}

interface Link { to: string; edge: GeoNetworkEdge; forward: boolean }
interface Graph { edges: GeoNetworkEdge[]; links: Map<string, Link[]>; length: Map<string, number> }

const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
export const lineLength = (line: Point[]) => line.slice(1).reduce((sum, p, i) => sum + distance(line[i]!, p), 0)

export const isRoad = (edge: GeoNetworkEdge) =>
  edge.category === 'primary-road' || edge.category === 'secondary-road' || edge.category === 'service-road'

const cached: { roads?: Graph; walks?: Graph } = {}
const isWalk = (edge: GeoNetworkEdge) => isRoad(edge) || edge.category === 'footway' || edge.category === 'pedestrian-path'

/** The largest connected group of roads. Isolated fragments are left out. Walkers also use footpaths, and one-way roads in both directions. */
function mainGraph(walking = false): Graph {
  const known = walking ? cached.walks : cached.roads
  if (known) return known
  const roads = walking ? geoNetwork.edges.filter(isWalk).map((edge) => ({ ...edge, oneway: false })) : geoNetwork.edges.filter(isRoad)
  const touching = new Map<string, GeoNetworkEdge[]>()
  for (const edge of roads) for (const id of [edge.from, edge.to]) touching.set(id, [...(touching.get(id) ?? []), edge])
  const seen = new Set<string>()
  let main = new Set<string>()
  for (const first of touching.keys()) {
    if (seen.has(first)) continue
    const group = new Set([first])
    const stack = [first]
    while (stack.length) {
      for (const edge of touching.get(stack.pop()!)!) for (const id of [edge.from, edge.to]) {
        if (!group.has(id)) { group.add(id); stack.push(id) }
      }
    }
    group.forEach((id) => seen.add(id))
    if (group.size > main.size) main = group
  }
  const edges = roads.filter((edge) => main.has(edge.from))
  const links = new Map<string, Link[]>()
  const link = (from: string, next: Link) => { const list = links.get(from); if (list) list.push(next); else links.set(from, [next]) }
  for (const edge of edges) {
    link(edge.from, { to: edge.to, edge, forward: true })
    if (!edge.oneway) link(edge.to, { to: edge.from, edge, forward: false })
  }
  return (cached[walking ? 'walks' : 'roads'] = { edges, links, length: new Map(edges.map((edge) => [edge.id, lineLength(edge.geometry)])) })
}

/** The nearest point on a road that belongs to the main network. */
export function snapToRoad(position: Point, walking = false): RoadSnap | null {
  let best: RoadSnap | null = null
  for (const edge of mainGraph(walking).edges) {
    let along = 0
    for (let i = 1; i < edge.geometry.length; i++) {
      const a = edge.geometry[i - 1]!
      const b = edge.geometry[i]!
      const size = distance(a, b)
      const t = size === 0 ? 0 : Math.min(1, Math.max(0, ((position.x - a.x) * (b.x - a.x) + (position.y - a.y) * (b.y - a.y)) / (size * size)))
      const point = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
      const offset = distance(point, position)
      if (!best || offset < best.offset) best = { edge, point, along: along + size * t, offset }
      along += size
    }
  }
  return best
}

/** The part of a line between two distances. Runs backwards when `to` is smaller. */
export function sliceLine(line: Point[], from: number, to: number): Point[] {
  if (from > to) return sliceLine(line, to, from).reverse()
  const out: Point[] = []
  let walked = 0
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!
    const b = line[i]!
    const size = distance(a, b)
    const at = (metres: number): Point => {
      const t = size === 0 ? 0 : (metres - walked) / size
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
    }
    if (walked + size >= from && walked <= to) {
      if (!out.length) out.push(at(Math.max(from, walked)))
      out.push(at(Math.min(to, walked + size)))
    }
    walked += size
  }
  return out.filter((p, i) => i === 0 || distance(p, out[i - 1]!) > 0.01)
}

/** Shortest route between two snapped positions, respecting one-way roads. */
export function roadRoute(start: RoadSnap, end: RoadSnap, walking = false): RoadRoute | null {
  const { links, length } = mainGraph(walking)
  const size = (edge: GeoNetworkEdge) => length.get(edge.id)!
  const cost = new Map<string, number>()
  const via = new Map<string, { from: string | null; link: Link }>()
  const open = new Set<string>()
  const reach = (id: string, metres: number, from: string | null, link: Link) => {
    if (metres < (cost.get(id) ?? Infinity)) { cost.set(id, metres); via.set(id, { from, link }); open.add(id) }
  }
  reach(start.edge.to, size(start.edge) - start.along, null, { to: start.edge.to, edge: start.edge, forward: true })
  if (!start.edge.oneway) reach(start.edge.from, start.along, null, { to: start.edge.from, edge: start.edge, forward: false })
  while (open.size) {
    let current = ''
    let low = Infinity
    for (const id of open) if (cost.get(id)! < low) { low = cost.get(id)!; current = id }
    open.delete(current)
    for (const next of links.get(current) ?? []) reach(next.to, low + size(next.edge), current, next)
  }

  const endings: { metres: number; node: string | null; tail: Point[] }[] = []
  if (start.edge.id === end.edge.id && (end.along >= start.along || !start.edge.oneway)) {
    endings.push({ metres: Math.abs(end.along - start.along), node: null, tail: sliceLine(end.edge.geometry, start.along, end.along) })
  }
  if (cost.has(end.edge.from)) endings.push({ metres: cost.get(end.edge.from)! + end.along, node: end.edge.from, tail: sliceLine(end.edge.geometry, 0, end.along) })
  if (!end.edge.oneway && cost.has(end.edge.to)) endings.push({ metres: cost.get(end.edge.to)! + size(end.edge) - end.along, node: end.edge.to, tail: sliceLine(end.edge.geometry, size(end.edge), end.along) })
  const best = endings.sort((a, b) => a.metres - b.metres)[0]
  if (!best) return null

  const parts: Point[][] = [best.tail]
  const edgeIds = [end.edge.id]
  for (let node = best.node; node !== null;) {
    const { from, link } = via.get(node)!
    const { edge, forward } = link
    parts.unshift(from === null
      ? sliceLine(edge.geometry, start.along, forward ? size(edge) : 0)
      : forward ? edge.geometry : [...edge.geometry].reverse())
    edgeIds.unshift(edge.id)
    node = from
  }
  const path = parts.flat().filter((p, i, all) => i === 0 || distance(p, all[i - 1]!) > 0.01)
  return { path, edgeIds: edgeIds.filter((id, i) => id !== edgeIds[i - 1]), lengthM: lineLength(path) }
}
