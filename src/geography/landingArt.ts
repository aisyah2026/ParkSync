import * as THREE from 'three'
import { campusViews, FOLLOW_AT } from './campusViews'
import type { CampusAtlas } from './campusAtlas'
import { driveFrom, JOURNEY_START, pointAt } from './demoVehicle'
import { aim, pictureMatrix } from './stillCamera'

/**
 * Where the route, the pins and the frame lie on the pictures of the landing
 * page. Development only: `tools/campus/landing.mjs` writes the result to a
 * small file, so the landing page loads no campus data.
 */
type Dot = { x: number; y: number }
const tenth = (v: number) => Math.round(v * 10) / 10

export function landingArt(atlas: CampusAtlas) {
  const views = campusViews(atlas)
  const camera = (id: string) => {
    const spec = views.find((v) => v.id === id)!
    const eye = new THREE.PerspectiveCamera()
    aim(eye, spec)
    const rows = pictureMatrix(eye, spec)
    /** Picture position of a place in scene units. */
    const at = ([x = 0, y = 0, z = 0.08]: number[]): Dot => {
      const [u, v, w] = rows.map((r) => r[0]! * x + r[1]! * y + r[2]! * z + r[3]!)
      return { x: tenth(u! / w!), y: tenth(v! / w!) }
    }
    return { spec, at, share: (p: number[]) => { const d = at(p); return { x: tenth((d.x / spec.width) * 100), y: tenth((d.y / spec.height) * 100) } } }
  }
  const hero = camera('island-hero-phone-campus')
  const slab = hero.spec.island!
  const turn = (slab.bearing * Math.PI) / 180
  const [along, across] = [[Math.cos(turn), Math.sin(turn)], [-Math.sin(turn), Math.cos(turn)]] as const
  /** Position on the slab: along its length and across it, in metres from the middle. */
  const own = (p: number[]) => { const [dx, dz] = [p[0]! * 13 - slab.x, -p[1]! * 13 - slab.z]; return [dx * along[0] + dz * along[1], dx * across[0] + dz * across[1]] as const }
  const place = (a: number, b: number) => [(slab.x + a * along[0] + b * across[0]) / 13, -(slab.z + a * along[1] + b * across[1]) / 13, 0]
  const inside = (p: number[]) => { const [a, b] = own(p); return Math.abs(a) < slab.half[0] - 24 && Math.abs(b) < slab.half[1] - 20 }
  const line = atlas.driving['demo-faculty-a']!.line
  const route = line.slice(line.findLastIndex((p) => !inside(p)) + 1)
  const first = route[0]!
  const next = route.find((p) => Math.hypot(p[0]! - first[0]!, p[1]! - first[1]!) > 2)!
  const size = Math.hypot(next[0]! - first[0]!, next[1]! - first[1]!)
  const [ux, uy] = [(next[0]! - first[0]!) / size, (next[1]! - first[1]!) / size]
  const o = hero.at(first)
  const step = (dx: number, dy: number) => { const p = hero.at([first[0]! + dx * 0.5, first[1]! + dy * 0.5]); return [p.x - o.x, p.y - o.y] as const }
  const ahead = step(ux, uy)
  const left = step(-uy, ux)
  const corners = (grow: number) => ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([a, b]) => hero.at(place(a * (slab.half[0] + grow), b * (slab.half[1] + grow))))

  const island = camera('island-campus-diorama')
  const court = camera('island-parking-court')
  const follow = camera('follow')
  // The route in front of the car on the evening picture.
  const drive = driveFrom(JOURNEY_START, 'demo-faculty-a')!
  const band = (width: number) => {
    const sides: [Dot[], Dot[]] = [[], []]
    for (let m = FOLLOW_AT + 5; m < FOLLOW_AT + 230; m += 2) {
      const p = pointAt(drive.path, m / drive.lengthM)
      const q = pointAt(drive.path, (m + 2) / drive.lengthM)
      const d = Math.hypot(q.x - p.x, q.z - p.z) || 1
      const [nx, nz] = [(-(q.z - p.z) / d) * width, ((q.x - p.x) / d) * width]
      sides[0].push(follow.at([(p.x + nx) / 13, -(p.z + nz) / 13, 0.05]))
      sides[1].push(follow.at([(p.x - nx) / 13, -(p.z - nz) / 13, 0.05]))
    }
    return [...sides[0], ...sides[1].reverse()]
  }
  return {
    page: {
      hero: {
        width: hero.spec.width, height: hero.spec.height,
        route: `M${route.map((p) => { const d = hero.at(p); return `${d.x} ${d.y}` }).join(' L')}`,
        start: o,
        /** Two ground directions in pixels: the way ahead and to the left. */
        heading: [...ahead, ...left].map(tenth),
        destination: hero.at(atlas.landmarks.fsktm!),
        ground: hero.at([...atlas.landmarks.fsktm!.slice(0, 2), 0]),
        parking: [hero.at(atlas.areas['demo-faculty-a']!.centre), hero.at(atlas.areas['demo-moto-fsktm']!.centre)],
        frame: corners(46),
        slab: corners(0),
      },
      diorama: { parking: island.share(atlas.areas['demo-faculty-a']!.centre), destination: island.share(atlas.landmarks.fsktm!) },
      court: { bay: court.share(atlas.closeup.sensors[atlas.closeup.focus]!.at) },
    },
    follow: { width: follow.spec.width, height: follow.spec.height, glow: band(2.6), edge: band(1.5), core: band(0.8) },
  }
}
