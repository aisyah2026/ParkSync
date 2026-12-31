import type { CampusMapSource, MapPoint, MapRoute } from '../../types/campusMap'
import geometry from './geometry/campus-map.json' with { type: 'json' }

const point = (pair: number[]): MapPoint => ({ x: pair[0]!, y: pair[1]! })
const points = (record: Record<string, number[]>) =>
  Object.fromEntries(Object.entries(record).map(([key, pair]) => [key, point(pair)]))

/**
 * Conceptual campus. The streets, buildings and distances are invented and do
 * not describe Universiti Malaya. Rendered by `tools/illustrations/campus_map.py`.
 */
export const conceptMap: CampusMapSource = {
  id: 'concept',
  conceptual: true,
  image: {
    src: '/images/app/campus-map.webp',
    srcSet: '/images/app/campus-map-1800.webp 1800w, /images/app/campus-map.webp 3600w',
    width: geometry.width,
    height: geometry.height,
    alt: 'Conceptual miniature campus with a ring road, white buildings, trees and car parks.',
  },
  currentLocation: point(geometry.start),
  landmarks: points(geometry.landmarks),
  parking: points(geometry.parking),
  driving: geometry.driving as Record<string, MapRoute>,
  walking: geometry.walking as Record<string, MapRoute>,
}
