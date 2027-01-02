import * as THREE from 'three'

/** Flat shapes on the ground plane (x east, z south), facing up. */
export interface GroundPoint { x: number; z: number }

/** Collects flat strips and areas into one mesh, so thousands of roads cost one draw. */
export class GroundMesh {
  private readonly position: number[] = []
  private readonly index: number[] = []

  /** Triangle with its front facing up, whichever way round the corners come. */
  private face(a: number, b: number, c: number) {
    const p = this.position
    const up = (p[b * 3 + 2]! - p[a * 3 + 2]!) * (p[c * 3]! - p[a * 3]!) - (p[b * 3]! - p[a * 3]!) * (p[c * 3 + 2]! - p[a * 3 + 2]!)
    this.index.push(a, ...(up >= 0 ? [b, c] : [c, b]))
  }

  private vertex(x: number, y: number, z: number) {
    this.position.push(x, y, z)
    return this.position.length / 3 - 1
  }

  /** A strip of even width along a line. Round ends close the gaps where roads meet. */
  ribbon(line: GroundPoint[], width: number, y: number, round = true) {
    const path = line.filter((p, i) => i === 0 || Math.hypot(p.x - line[i - 1]!.x, p.z - line[i - 1]!.z) > 0.01)
    if (path.length < 2) return this
    const half = width / 2
    let previous: [number, number] | null = null
    path.forEach((p, i) => {
      const before = path[Math.max(0, i - 1)]!
      const after = path[Math.min(path.length - 1, i + 1)]!
      const unit = (a: GroundPoint, b: GroundPoint) => { const l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: (b.x - a.x) / l, z: (b.z - a.z) / l } }
      const come = i === 0 ? unit(p, after) : unit(before, p)
      const go = i === path.length - 1 ? come : unit(p, after)
      let nx = -(come.z + go.z)
      let nz = come.x + go.x
      const l = Math.hypot(nx, nz)
      if (l < 0.01) { nx = -come.z; nz = come.x } else { nx /= l; nz /= l }
      // Longer at bends, so the strip keeps its width, within reason.
      const reach = half / Math.max(0.5, Math.abs(nx * -come.z + nz * come.x))
      const pair: [number, number] = [this.vertex(p.x + nx * reach, y, p.z + nz * reach), this.vertex(p.x - nx * reach, y, p.z - nz * reach)]
      if (previous) { this.face(previous[0], previous[1], pair[0]); this.face(previous[1], pair[1], pair[0]) }
      previous = pair
    })
    if (round) for (const end of [path[0]!, path[path.length - 1]!]) this.disc(end, half, y)
    return this
  }

  disc(centre: GroundPoint, radius: number, y: number, sides = 10) {
    const middle = this.vertex(centre.x, y, centre.z)
    const rim = Array.from({ length: sides }, (_, i) => this.vertex(centre.x + Math.cos((i / sides) * Math.PI * 2) * radius, y, centre.z + Math.sin((i / sides) * Math.PI * 2) * radius))
    rim.forEach((v, i) => this.face(middle, v, rim[(i + 1) % sides]!))
    return this
  }

  area(outline: GroundPoint[], y: number) {
    const open = outline.length > 1 && Math.hypot(outline[0]!.x - outline[outline.length - 1]!.x, outline[0]!.z - outline[outline.length - 1]!.z) < 0.01 ? outline.slice(0, -1) : outline
    const ids = open.map((p) => this.vertex(p.x, y, p.z))
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(open.map((p) => new THREE.Vector2(p.x, p.z)), [])) this.face(ids[a!]!, ids[b!]!, ids[c!]!)
    return this
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3))
    // One repeat of a ground texture every 16 metres, the same across all flat layers.
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.position.flatMap((v, i) => (i % 3 === 0 ? [v / 16, this.position[i + 2]! / 16] : [])), 2))
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
    geometry.setIndex(this.index)
    return geometry
  }
}

/** Points at even distances, so a share of the points is the same share of the length. */
export function evenPoints(path: GroundPoint[], step: number): GroundPoint[] {
  const total = path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - path[i]!.x, p.z - path[i]!.z), 0)
  const count = Math.max(1, Math.ceil(total / step))
  const out: GroundPoint[] = []
  let i = 1
  let walked = 0
  for (let n = 0; n <= count; n++) {
    const target = (total * n) / count
    let size = Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.z - path[i - 1]!.z)
    while (i < path.length - 1 && walked + size < target) {
      walked += size
      i++
      size = Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.z - path[i - 1]!.z)
    }
    const t = size === 0 ? 0 : Math.min(1, (target - walked) / size)
    out.push({ x: path[i - 1]!.x + (path[i]!.x - path[i - 1]!.x) * t, z: path[i - 1]!.z + (path[i]!.z - path[i - 1]!.z) * t })
  }
  return out
}
