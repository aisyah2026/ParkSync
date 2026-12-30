import type { MapPoint } from '../types/campusMap'
import type { CampusScene, ScenePoint, Viewpoint } from './types'

/** Nearer than this the point is beside or behind the camera. */
const NEAR = 0.6

export interface Projected extends MapPoint {
  depth: number
}

/** Takes a scene position to picture pixels. Null when it is behind the camera. */
export function project({ matrix }: Viewpoint, [x, y, z = 0.08]: ScenePoint): Projected | null {
  const [u, v, w] = matrix.map((row) => row[0]! * x + row[1]! * y + row[2]! * z + row[3]!)
  if (!(w! > NEAR)) return null
  return { x: u! / w!, y: v! / w!, depth: w! }
}

/** True when the position lands inside the picture, with an optional margin in pixels. */
export function inShot(view: Viewpoint, point: ScenePoint, margin = 0) {
  const at = project(view, point)
  return Boolean(at && at.x > -margin && at.y > -margin && at.x < view.width + margin && at.y < view.height + margin)
}

const text = (points: Projected[]) => points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L')

/** Closed shape on the ground. Empty when any corner is behind the camera. */
export function projectShape(view: Viewpoint, outline: ScenePoint[]) {
  const points = outline.map((point) => project(view, point))
  return points.every((point) => point !== null) ? `M${text(points as Projected[])}Z` : ''
}

/** Line in the scene, cut where it passes behind the camera. */
export function projectLine(view: Viewpoint, line: ScenePoint[]) {
  const runs: Projected[][] = [[]]
  for (const point of line) {
    const at = project(view, point)
    if (at) runs[runs.length - 1]!.push(at)
    else if (runs[runs.length - 1]!.length) runs.push([])
  }
  return runs.filter((run) => run.length > 1).map((run) => `M${text(run)}`).join(' ')
}

export const circle = ([x, y, z]: ScenePoint, radius: number, steps = 48): ScenePoint[] =>
  Array.from({ length: steps }, (_, i) => [x + radius * Math.cos((i / steps) * 2 * Math.PI), y + radius * Math.sin((i / steps) * 2 * Math.PI), z])

/** Arched line between two positions, for wireless links. */
export function arc(from: ScenePoint, to: ScenePoint, lift: number, steps = 24): ScenePoint[] {
  const [x0, y0, z0 = 0] = from
  const [x1, y1, z1 = 0] = to
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps
    return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t + Math.sin(t * Math.PI) * lift]
  })
}

const key = ([x, y]: ScenePoint) => `${x},${y}`

/** A flat band on the ground, split into the parts in clear view and the parts behind buildings. */
export function projectBand(view: Viewpoint, line: ScenePoint[], width: number) {
  const points = line.filter((point, i) => i === 0 || Math.hypot(point[0] - line[i - 1]![0], point[1] - line[i - 1]![1]) > 0.02)
  const sides = points.map((point, i) => {
    const before = points[Math.max(0, i - 1)]!
    const after = points[Math.min(points.length - 1, i + 1)]!
    const length = Math.hypot(after[0] - before[0], after[1] - before[1]) || 1
    const nx = (-(after[1] - before[1]) / length) * (width / 2)
    const ny = ((after[0] - before[0]) / length) * (width / 2)
    return {
      left: project(view, [point[0] + nx, point[1] + ny]),
      right: project(view, [point[0] - nx, point[1] - ny]),
      hidden: view.hidden.has(key(point)),
    }
  })
  const clear: string[] = []
  const behind: string[] = []
  let run: { left: Projected; right: Projected }[] = []
  let hidden = sides[0]?.hidden ?? false
  const flush = () => {
    if (run.length > 1) {
      ;(hidden ? behind : clear).push(`M${text([...run.map((s) => s.left), ...run.map((s) => s.right).reverse()])}Z`)
    }
  }
  for (const side of sides) {
    if (!side.left || !side.right) {
      flush()
      run = []
      continue
    }
    const pair = { left: side.left, right: side.right }
    if (side.hidden !== hidden) {
      run.push(pair)
      flush()
      run = []
      hidden = side.hidden
    }
    run.push(pair)
  }
  flush()
  return { clear: clear.join(' '), behind: behind.join(' ') }
}

export interface PathCursor {
  length: number
  at: (distance: number) => { point: ScenePoint; dx: number; dy: number; key: string }
}

/** Walks along a scene line by distance. */
export function pathCursor(line: ScenePoint[]): PathCursor {
  const marks = [0]
  for (let i = 1; i < line.length; i += 1) marks.push(marks[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]))
  const length = marks[marks.length - 1]!
  return {
    length,
    at: (distance) => {
      const d = Math.min(length, Math.max(0, distance))
      let i = 1
      while (i < marks.length - 1 && marks[i]! < d) i += 1
      const a = line[i - 1]!
      const b = line[i]!
      const span = marks[i]! - marks[i - 1]! || 1
      const t = (d - marks[i - 1]!) / span
      return { point: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], dx: (b[0] - a[0]) / span, dy: (b[1] - a[1]) / span, key: key(t < 0.5 ? a : b) }
    },
  }
}

/** The first part of a line, up to a share of its length. */
export function partOf(line: ScenePoint[], share: number): ScenePoint[] {
  if (share >= 1) return line
  const cursor = pathCursor(line)
  const stop = cursor.length * Math.max(0, share)
  const part: ScenePoint[] = []
  let walked = 0
  for (let i = 0; i < line.length; i += 1) {
    if (i) walked += Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1])
    if (walked >= stop) break
    part.push(line[i]!)
  }
  part.push(cursor.at(stop).point)
  return part
}

export const lineMetres = (scene: CampusScene, line: ScenePoint[]) => pathCursor(line).length * scene.metresPerUnit
