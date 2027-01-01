import { archBearing } from './architecture'
import { buildingMeshSpecs, groundExtent, landmarkMarkerSpecs, parkingMeshSpecs, UM_CENTRAL_HUB } from './scene3d'
import { evenPoints } from './groundShapes'
import { grown, outward } from './solidMesh'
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

/** Place of the illustrative gateway mast: outside the kerb, on the far side of the usual view, off the way in. */
export function gatewaySpot(spec: ReturnType<typeof parkingMeshSpecs>[number]): { x: number; z: number } {
  const view = placeView(spec.facilityId)!
  const own = spec.spots[spec.arrivalSpot]
  const near = own ? centroid(own) : centroid(spec.boundary)
  const angle = (view.bearing * Math.PI) / 180
  const edge = evenPoints([...grown(outward(spec.boundary), 1.6), grown(outward(spec.boundary), 1.6)[0]!], 2)
  const score = (p: { x: number; z: number }) => {
    const [dx, dz] = [p.x - near.x, p.z - near.z]
    // Behind the space and to the left of it, but not far away.
    return -(dx * Math.cos(angle) + dz * Math.sin(angle)) - 0.5 * (dx * Math.sin(angle) - dz * Math.cos(angle)) - Math.max(0, Math.hypot(dx, dz) - 22) * 3 - (spec.access.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 6) ? 100 : 0)
  }
  return edge.reduce((best, p) => (score(p) > score(best) ? p : best))
}

/** The space where the guided car, or the last arriving car, parks. */
export function bayView(facilityId: string): StillView | null {
  const spec = parkingMeshSpecs().find((p) => p.facilityId === facilityId)
  const spot = spec?.spots[spec.arrivalSpot]
  const view = placeView(facilityId)
  return view && spot ? { ...view, look: centroid(spot) } : view
}

/** Close to the parked car, with room above it for the gateway and the cloud. */
export function parkedView(facilityId: string): StillView | null {
  const view = bayView(facilityId)
  return view && { ...view, distance: Math.min(view.distance, 155), lift: 19 }
}

/** Faculty zone A is seen from the road side, with FSKTM behind it. */
const FACULTY_BEARING = -62

function findView(id: string): StillView | null {
  // High above the story, with the whole campus in the picture.
  if (id === 'campus') return { look: { x: -480, z: -520 }, distance: 1250, bearing: DEFAULT_BEARING }
  const buildings = buildingMeshSpecs()
  const parking = parkingMeshSpecs().find((p) => p.facilityId === id)
  if (parking) {
    const look = centroid(parking.boundary)
    // Small areas are seen from closer by.
    const reach = Math.max(...parking.boundary.map((p) => Math.hypot(p.x - look.x, p.z - look.z)))
    return { look, distance: Math.min(230, Math.max(130, reach * 7)), bearing: id === 'demo-faculty-a' ? FACULTY_BEARING : clearBearing([look, ...parking.boundary], buildings) }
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
  if (id === 'umcentral') return { look: UM_CENTRAL_HUB.at, distance: 150, bearing: DEFAULT_BEARING + 160 }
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
