/** Contract between the map screens and whatever draws the campus. */

/** A position in the pixel space of the map artwork. */
export interface MapPoint {
  x: number
  y: number
}

export interface MapRoute {
  /** SVG path in the pixel space of the map artwork. */
  path: string
  /** The same line as positions. */
  line: MapPoint[]
  metres: number
}

/** Everything the campus map needs to draw itself. The interface never assumes a layout. */
export interface CampusMapSource {
  id: string
  image: { src: string; srcSet?: string; width: number; height: number; alt: string }
  currentLocation: MapPoint
  landmarks: Record<string, MapPoint>
  parking: Record<string, MapPoint>
  /** Route to each parking area, keyed by area id. */
  driving: Record<string, MapRoute>
  /** Route on foot, keyed by `destinationId|areaId`. */
  walking: Record<string, MapRoute>
}

/** Overlay geometry for one navigation view, in the pixel space of its image. */
export interface NavigationSceneSource {
  image: { src: string; srcSet?: string; width: number; height: number; alt: string }
  ribbon: string
  core: string
  chevrons: string[]
  halo: string
  puck: string
  disc: string
  arrow: string
  end: string
  /** Arrowhead for a route that carries on out of view. */
  head?: string
  marker?: { kind: 'destination' | 'parking'; point: MapPoint; width: number }
}

export type Manoeuvre = 'straight' | 'left' | 'right' | 'arrive'

export interface NavigationStep {
  manoeuvre: Manoeuvre
  /** Distance from the step before. All steps add up to the trip. */
  metres: number
  text: string
  detail: string
  scene: NavigationSceneSource
  /** Share of the trip still to go, 1 to 0. */
  remaining: number
}
