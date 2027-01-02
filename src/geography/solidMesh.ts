import * as THREE from 'three'
import type { GroundPoint } from './groundShapes'

type V = [number, number, number]

/** Collects coloured flat faces into one geometry, so a detailed building stays one draw. */
export class SolidMesh {
  private readonly position: number[] = []
  private readonly normal: number[] = []
  private readonly colour: number[] = []
  private readonly uv: number[] = []

  get empty() { return this.position.length === 0 }

  /** `uv` places a facade texture. Without it the face shows the plain corner of that texture. */
  triangle(a: V, b: V, c: V, colour: string, uv: readonly number[] = PLAIN) {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
    const l = Math.hypot(n[0]!, n[1]!, n[2]!)
    if (l < 1e-6) return this
    const { r, g, b: blue } = shade(colour)
    for (const p of [a, b, c]) { this.position.push(...p); this.normal.push(n[0]! / l, n[1]! / l, n[2]! / l); this.colour.push(r, g, blue) }
    this.uv.push(...uv)
    return this
  }

  /** Upright walls with a repeating facade: one window every `bay` metres and every storey. */
  facade(outline: GroundPoint[], from: number, to: number, storeys: number, bay: number, colour: string) {
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length]!
      const l = Math.hypot(b.x - a.x, b.z - a.z)
      const n = Math.floor(l / bay)
      if (n < 1) { this.quad([a.x, from, a.z], [b.x, from, b.z], [b.x, to, b.z], [a.x, to, a.z], colour); return }
      const [p, q, r, s]: [V, V, V, V] = [[a.x, from, a.z], [b.x, from, b.z], [b.x, to, b.z], [a.x, to, a.z]]
      this.triangle(p, q, r, colour, [0, 0, n, 0, n, storeys]).triangle(p, r, s, colour, [0, 0, n, storeys, 0, storeys])
    })
    return this
  }

  quad(a: V, b: V, c: V, d: V, colour: string) { return this.triangle(a, b, c, colour).triangle(a, c, d, colour) }

  /** A level face, facing up or down. The outline runs as `outward` gives it. */
  cap(outline: GroundPoint[], y: number, colour: string, up = true) {
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(outline.map((p) => new THREE.Vector2(p.x, p.z)), [])) {
      const [a, b, c] = [outline[i!]!, outline[j!]!, outline[k!]!]
      const facing = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z) > 0
      const [p, q, r] = facing === up ? [a, b, c] : [a, c, b]
      this.triangle([p.x, y, p.z], [q.x, y, q.z], [r.x, y, r.z], colour)
    }
    return this
  }

  /** Upright walls on an outline, with a level top and, when it floats, a bottom. */
  prism(outline: GroundPoint[], from: number, to: number, colour: string, top = colour, bottom = false) {
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length]!
      this.quad([a.x, from, a.z], [b.x, from, b.z], [b.x, to, b.z], [a.x, to, a.z], colour)
    })
    this.cap(outline, to, top)
    if (bottom) this.cap(outline, from, colour, false)
    return this
  }

  /** A box around a point on the ground, turned so that its length follows `u`. */
  box(at: GroundPoint, u: GroundPoint, length: number, width: number, from: number, to: number, colour: string, top = colour) {
    return this.prism(rectangle(at, u, length, width), from, to, colour, top, from > 0.1)
  }

  /** A square beam between two points. */
  beam(a: V, b: V, width: number, colour: string) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()
    const side = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.98 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize()
    const up = new THREE.Vector3().crossVectors(side, d)
    const ring = (p: V) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([s, t]): V => [0, 1, 2].map((i) => p[i]! + (side.getComponent(i) * s! + up.getComponent(i) * t!) * width / 2) as V)
    const [p, q] = [ring(a), ring(b)]
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(p[j]!, p[i]!, q[i]!, q[j]!, colour) }
    return this.quad(p[0]!, p[1]!, p[2]!, p[3]!, colour).quad(q[3]!, q[2]!, q[1]!, q[0]!, colour)
  }

  /** A round tower. */
  drum(at: GroundPoint, radius: number, from: number, to: number, colour: string, top = colour) {
    return this.prism(outward(Array.from({ length: 20 }, (_, i) => ({ x: at.x + Math.cos((i / 10) * Math.PI) * radius, z: at.z + Math.sin((i / 10) * Math.PI) * radius }))), from, to, colour, top)
  }

  /** A roof with two slopes. The ridge runs along `u`. */
  gable(at: GroundPoint, u: GroundPoint, length: number, width: number, from: number, rise: number, colour: string, ends: string) {
    const [a, b, c, d] = rectangle(at, u, length, width) as [GroundPoint, GroundPoint, GroundPoint, GroundPoint]
    const g = (p: GroundPoint): V => [p.x, from, p.z]
    const e: V = [at.x + (u.x * length) / 2, from + rise, at.z + (u.z * length) / 2]
    const f: V = [at.x - (u.x * length) / 2, from + rise, at.z - (u.z * length) / 2]
    this.quad(g(a), g(b), e, f, colour).quad(g(c), g(d), f, e, colour)
    return this.triangle(g(b), g(c), e, ends).triangle(g(d), g(a), f, ends).cap([a, b, c, d], from, ends, false)
  }

  /** A roof with four slopes over a rectangle. */
  hip(at: GroundPoint, u: GroundPoint, length: number, width: number, from: number, rise: number, colour: string) {
    const [a, b, c, d] = rectangle(at, u, length, width) as [GroundPoint, GroundPoint, GroundPoint, GroundPoint]
    const half = Math.max(0, length - width * 0.8) / 2
    const e: V = [at.x + u.x * half, from + rise, at.z + u.z * half]
    const f: V = [at.x - u.x * half, from + rise, at.z - u.z * half]
    const g = (p: GroundPoint): V => [p.x, from, p.z]
    // The corners run: -u, +u on one side, then +u, -u on the other.
    this.quad(g(a), g(b), e, f, colour).triangle(g(b), g(c), e, colour).quad(g(c), g(d), f, e, colour).triangle(g(d), g(a), f, colour)
    return this.cap([a, b, c, d], from, colour, false)
  }

  /** A curved roof along `u`. */
  vault(at: GroundPoint, u: GroundPoint, length: number, width: number, from: number, rise: number, colour: string, ends: string, sides = 12) {
    const v = { x: -u.z, z: u.x }
    const p = (l: number, w: number, y: number): V => [at.x + u.x * l + v.x * w, y, at.z + u.z * l + v.z * w]
    const arc = Array.from({ length: sides + 1 }, (_, i) => { const t = Math.PI * (i / sides); return { w: Math.cos(t) * width / 2, y: from + Math.sin(t) * rise } })
    for (let i = 0; i < sides; i++) {
      const [a, b] = [arc[i]!, arc[i + 1]!]
      this.quad(p(-length / 2, a.w, a.y), p(length / 2, a.w, a.y), p(length / 2, b.w, b.y), p(-length / 2, b.w, b.y), colour)
      for (const end of [length / 2, -length / 2]) {
        const tri = [p(end, a.w, a.y), p(end, b.w, b.y), p(end, 0, from)] as const
        if (end < 0) this.triangle(tri[0], tri[1], tri[2], ends)
        else this.triangle(tri[1], tri[0], tri[2], ends)
      }
    }
    return this
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3))
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colour, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    return geometry
  }
}

/** A point of the facade texture without a window. */
const PLAIN = [0.03, 0.03, 0.03, 0.03, 0.03, 0.03] as const

const shades = new Map<string, THREE.Color>()
const shade = (colour: string) => {
  if (!shades.has(colour)) shades.set(colour, new THREE.Color(colour))
  return shades.get(colour)!
}

export function rectangle(at: GroundPoint, u: GroundPoint, length: number, width: number): GroundPoint[] {
  const v = { x: -u.z, z: u.x }
  return outward([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: at.x + (u.x * a! * length + v.x * b! * width) / 2, z: at.z + (u.z * a! * length + v.z * b! * width) / 2 })))
}

/** Twice the signed area. Negative means that walls built on the outline face outwards. */
const winding = (o: GroundPoint[]) => o.reduce((sum, a, i) => { const b = o[(i + 1) % o.length]!; return sum + a.x * b.z - b.x * a.z }, 0)

/** The outline in the direction that makes walls face outwards, without repeated or needless points. */
export function outward(outline: GroundPoint[]): GroundPoint[] {
  const spaced = outline.filter((p, i) => { const q = outline[(i + 1) % outline.length]!; return Math.hypot(p.x - q.x, p.z - q.z) > 0.6 })
  const bent = spaced.filter((p, i) => {
    const a = spaced[(i + spaced.length - 1) % spaced.length]!
    const b = spaced[(i + 1) % spaced.length]!
    const cross = (p.x - a.x) * (b.z - p.z) - (p.z - a.z) * (b.x - p.x)
    return Math.abs(cross) > 0.02 * Math.hypot(p.x - a.x, p.z - a.z) * Math.hypot(b.x - p.x, b.z - p.z)
  })
  const clean = bent.length >= 3 ? bent : outline
  return winding(clean) > 0 ? [...clean].reverse() : clean
}

/** The outline moved outwards by a distance, or inwards when negative. */
export function grown(outline: GroundPoint[], by: number): GroundPoint[] {
  return outline.map((p, i) => {
    const a = outline[(i + outline.length - 1) % outline.length]!
    const b = outline[(i + 1) % outline.length]!
    const n = (s: GroundPoint, t: GroundPoint) => { const l = Math.hypot(t.x - s.x, t.z - s.z) || 1; return { x: -(t.z - s.z) / l, z: (t.x - s.x) / l } }
    const [m, o] = [n(a, p), n(p, b)]
    const size = Math.max(0.55, 1 + m.x * o.x + m.z * o.z)
    return { x: p.x + ((m.x + o.x) / size) * by, z: p.z + ((m.z + o.z) / size) * by }
  })
}

/** The smallest rectangle around an outline, and the share of it that the outline fills. */
export function fitRectangle(outline: GroundPoint[]): { at: GroundPoint; u: GroundPoint; length: number; width: number; fill: number } {
  let best = { at: outline[0]!, u: { x: 1, z: 0 }, length: 0, width: 0, fill: 0, area: Infinity }
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length]!
    const l = Math.hypot(q.x - p.x, q.z - p.z)
    if (l < 0.5) return
    const u = { x: (q.x - p.x) / l, z: (q.z - p.z) / l }
    const along = outline.map((o) => o.x * u.x + o.z * u.z)
    const across = outline.map((o) => -o.x * u.z + o.z * u.x)
    const [a, b, c, d] = [Math.min(...along), Math.max(...along), Math.min(...across), Math.max(...across)]
    const area = (b - a) * (d - c)
    if (area >= best.area) return
    const [m, n] = [(a + b) / 2, (c + d) / 2]
    const at = { x: m * u.x - n * u.z, z: m * u.z + n * u.x }
    best = b - a >= d - c ? { at, u, length: b - a, width: d - c, fill: 0, area } : { at, u: { x: -u.z, z: u.x }, length: d - c, width: b - a, fill: 0, area }
  })
  return { at: best.at, u: best.u, length: best.length, width: best.width, fill: Math.abs(winding(outline)) / 2 / best.area }
}
