import { findDestination } from '../../hooks/useParkingData'
import type { CameraMatrix, Viewpoint } from '../types'
import stills from './geometry/viewpoints.json' with { type: 'json' }
import { conceptScene } from './scene'

interface Still { width: number; height: number; matrix: CameraMatrix; streets: string[] }

const alts: Record<string, string> = {
  overview: 'Conceptual miniature campus seen from above, with a ring road, white buildings, trees and car parks.',
  aerial: 'Conceptual miniature campus from a low aerial camera, with hazy hills on the horizon.',
  isometric: 'Conceptual miniature campus in a flat isometric view.',
  street: 'Street-level view along a conceptual campus road.',
  follow: 'View from behind a blue car on a conceptual campus avenue.',
  bay: 'Close view of a row of parking bays with one free bay.',
  sensor: 'Close view of a small round sensor in an empty parking bay.',
  'bay-car': 'Close view of a row of parking bays with every bay in focus taken.',
  'sensor-car': 'A pink car parked over the sensor in the bay.',
}

const folder = '/images/campus'
const has = { dusk: ['overview', 'aerial'], bare: ['overview'] }
/** Positions behind a building, from the per-street strings in the still's data. */
const hiddenPoints = (streets: string[]) =>
  new Set(streets.flatMap((flags, i) => [...flags].flatMap((flag, j) => (flag === '0' ? [conceptScene.streets[i]![j]!.slice(0, 2).join(',')] : []))))

function describe(id: string) {
  if (id.startsWith('landmark-')) return `Conceptual model of ${findDestination(id.slice(9))?.name ?? 'a landmark'}.`
  if (id.endsWith('-full')) return 'Close view of a conceptual parking area with every bay taken.'
  if (id.startsWith('area-')) return 'Close view of a conceptual parking area.'
  return alts[id] ?? 'Conceptual campus view.'
}

/** Rendered camera positions. Phase 7 replaces them with a live camera. */
export const viewpoints: Record<string, Viewpoint> = Object.fromEntries(
  Object.entries(stills as unknown as Record<string, Still>).map(([id, still]) => {
    const flat = id === 'isometric'
    const src = flat ? '/images/app/campus-map.webp' : `${folder}/${id}.webp`
    const small = flat ? '/images/app/campus-map-1800.webp 1800w' : `${folder}/${id}-1200.webp 1200w`
    const full = flat ? 3600 : ['overview', 'aerial'].includes(id) ? 2400 : 1680
    return [id, {
      id,
      width: still.width,
      height: still.height,
      matrix: still.matrix,
      hidden: hiddenPoints(still.streets),
      wide: ['overview', 'aerial', 'isometric'].includes(id),
      image: { src, srcSet: `${small}, ${src} ${full}w`, thumb: flat ? '/images/app/campus-map-1800.webp' : `${folder}/${id}-thumb.webp`, alt: describe(id) },
      dusk: has.dusk.includes(id) ? `${folder}/${id}-dusk.webp` : undefined,
      bare: has.bare.includes(id) ? `${folder}/${id}-bare.webp` : undefined,
    } satisfies Viewpoint]
  }),
)

export const viewpoint = (id: string): Viewpoint => viewpoints[id] ?? viewpoints.overview!
export const landmarkView = (destinationId: string) => `landmark-${destinationId}`
export const areaView = (areaId: string) => `area-${areaId.replace('demo-', '')}`
