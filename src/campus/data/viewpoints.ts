import { findDestination } from '../../data/demo/destinations'
import type { CameraMatrix, Viewpoint } from '../types'
import stills from './geometry/viewpoints.json' with { type: 'json' }
import { campusScene, routePositions } from './scene'

interface Still { width: number; height: number; matrix: CameraMatrix; hidden: string }

const alts: Record<string, string> = {
  overview: 'Stylised UM campus seen from above, with the nine landmarks, campus roads, trees and the neighbourhood around it.',
  aerial: 'Stylised UM campus from a low aerial camera, with hazy hills on the horizon.',
  isometric: 'Stylised map of the UM campus with buildings, roads, trees and car parks.',
  street: 'Campus road on the way to FSKTM.',
  follow: 'View from behind a blue car on the way to FSKTM.',
  bay: 'Close view of parking spaces in Faculty zone A with one free space.',
  sensor: 'Close view of a small round sensor in an empty space of Faculty zone A.',
  'bay-car': 'Close view of parking spaces in Faculty zone A with every space in focus taken.',
  'sensor-car': 'A pink car parked over the sensor in Faculty zone A.',
}

const folder = '/images/campus'
const WIDE = ['overview', 'aerial', 'isometric']

const known = routePositions()

/** Positions behind a building, from runs such as "12-4 30". */
function hiddenPoints(runs: string): ReadonlySet<string> {
  const out = new Set<string>()
  for (const run of runs ? runs.split(' ') : []) {
    const [from, count = 1] = run.split('-').map(Number)
    for (let i = from!; i < from! + count; i += 1) out.add(known[i]!)
  }
  return out
}

function describe(id: string) {
  if (id.startsWith('landmark-')) return `Stylised model of ${findDestination(id.slice(9))?.name ?? 'a landmark'}.`
  if (id.endsWith('-full')) return 'Close view of Faculty zone A with every space taken, simulated.'
  if (id.startsWith('area-')) return 'Close view of the parking area on the stylised UM campus.'
  if (id.startsWith('turn-')) return 'Junction on the stylised UM campus with the route painted on the road.'
  if (id.startsWith('enter-')) return 'Way in to the parking area on the stylised UM campus.'
  if (id.startsWith('walk-')) return `Last part of the walk to ${findDestination(id.split('-')[1])?.name ?? 'the destination'} on the stylised UM campus.`
  return alts[id] ?? 'Stylised view of the UM campus.'
}

/** Size of one scene unit in pixels near the middle of the picture, before the wide views got smaller. */
const USUAL = 31

/** How much larger than life roads and cars are drawn, so they stay readable from far away. */
function symbolOf(id: string, matrix: CameraMatrix, width: number): number {
  if (!WIDE.includes(id)) return 1
  const [x, y] = campusScene.landmarks.dtc!
  const at = (px: number) => { const [u, , w] = matrix.map((row) => row[0]! * px + row[1]! * y + row[3]!); return u! / w! }
  return Math.max(1, (USUAL * width) / 2400 / Math.abs(at(x + 1) - at(x)))
}

/** Camera positions rendered from the 3D campus by `tools/campus/render.mjs`. */
export const viewpoints: Record<string, Viewpoint> = Object.fromEntries(
  Object.entries(stills as unknown as Record<string, Still>).map(([id, still]) => {
    const flat = id === 'isometric'
    const guide = /^(turn|enter|walk)-/.test(id)
    const src = flat ? '/images/app/campus-map.webp' : `${folder}/${id}.webp`
    const small = flat ? '/images/app/campus-map-1800.webp 1800w, ' : guide ? '' : `${folder}/${id}-1200.webp 1200w, `
    const full = flat ? 3600 : guide ? 1280 : ['overview', 'aerial'].includes(id) ? 2400 : 1680
    return [id, {
      id,
      width: still.width,
      height: still.height,
      matrix: still.matrix,
      hidden: hiddenPoints(still.hidden),
      wide: WIDE.includes(id),
      symbol: symbolOf(id, still.matrix, still.width),
      image: { src, srcSet: `${small}${src} ${full}w`, thumb: flat ? '/images/app/campus-map-1800.webp' : guide ? src : `${folder}/${id}-thumb.webp`, alt: describe(id) },
      dusk: ['overview', 'aerial'].includes(id) ? `${folder}/${id}-dusk.webp` : undefined,
      bare: id === 'overview' ? `${folder}/${id}-bare.webp` : undefined,
    } satisfies Viewpoint]
  }),
)

export const viewpoint = (id: string): Viewpoint => viewpoints[id] ?? viewpoints.overview!
export const landmarkView = (destinationId: string) => `landmark-${destinationId}`
export const areaView = (areaId: string) => `area-${areaId.replace('demo-', '')}`
