import { archBearing } from './architecture'
import { buildingMeshSpecs, groundExtent, landmarkMarkerSpecs, parkingMeshSpecs, UM_CENTRAL_HUB } from './scene3d'
import { clearBearing, DEFAULT_BEARING } from './viewBearing'

/** A place to look at, from a distance and a direction. */
export interface StillView { look: { x: number; z: number }; distance: number; bearing: number; /** Height of the point looked at, for tall buildings. */ lift?: number }

export function centroid(polygon: { x: number; z: number }[]): { x: number; z: number } {
  const n = polygon.length
  return { x: polygon.reduce((sum, p) => sum + p.x, 0) / n, z: polygon.reduce((sum, p) => sum + p.z, 0) / n }
}

/** Landmarks in the opening picture of Director Mode. */
const STORY_LANDMARKS = ['fsktm', 'kk10']
const views = new Map<string, StillView | null>()

/** The view of a parking facility or a landmark, from a side where no building hides it. */
export function placeView(id: string): StillView | null {
  if (!views.has(id)) views.set(id, findView(id))
  return views.get(id)!
}

function findView(id: string): StillView | null {
  const buildings = buildingMeshSpecs()
  const parking = parkingMeshSpecs().find((p) => p.facilityId === id)
  if (parking) {
    const look = centroid(parking.boundary)
    // Small areas are seen from closer by.
    const reach = Math.max(...parking.boundary.map((p) => Math.hypot(p.x - look.x, p.z - look.z)))
    return { look, distance: Math.min(230, Math.max(130, reach * 7)), bearing: clearBearing([look, ...parking.boundary], buildings) }
  }
  // The buildings, not the map pin, which can stand at the edge of a site.
  const own = buildings.filter((b) => b.landmarkId === id)
  if (own.length > 0) {
    const look = centroid(own.map((b) => centroid(b.polygon)))
    const reach = Math.max(...own.flatMap((b) => b.polygon.map((p) => Math.hypot(p.x - look.x, p.z - look.z))))
    // The Chancellery is seen from its entrance side, where the great arch is.
    const front = id === 'chancellery' ? archBearing(own.find((b) => b.isLandmarkRepresentation) ?? own[0]!) - 28 : DEFAULT_BEARING
    return { look, distance: Math.min(480, Math.max(230, reach * 4.4)), bearing: front, lift: id === 'chancellery' ? 13 : 0 }
  }
  if (id === 'umcentral') return { look: UM_CENTRAL_HUB.at, distance: 230, bearing: DEFAULT_BEARING }
  const marker = landmarkMarkerSpecs().find((m) => m.id === id)
  return marker ? { look: marker.world, distance: 480, bearing: DEFAULT_BEARING } : null
}

/** The part of campus where the story of Director Mode happens. */
export const storyView = (): StillView => ({ look: centroid(landmarkMarkerSpecs().filter((m) => STORY_LANDMARKS.includes(m.id)).map((m) => m.world)), distance: 900, bearing: DEFAULT_BEARING })

export function campusView(): StillView {
  const extent = groundExtent()
  return { look: { x: extent.centreX, z: extent.centreZ }, distance: 2300, bearing: DEFAULT_BEARING }
}

/** Further apart than this, the picture cuts through a cloud veil instead of gliding. */
export const GLIDE_REACH = 260
