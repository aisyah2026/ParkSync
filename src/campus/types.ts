/** Contracts between the campus scene, whatever draws it, and the interface on top. */

/** Scene position: east, north and height, in scene units. */
export type ScenePoint = readonly [x: number, y: number, z?: number]

/** Three rows that take a scene position to picture pixels, before dividing by depth. */
export type CameraMatrix = readonly (readonly number[])[]

/**
 * The campus as data, worked out from the mapped campus of the 3D view.
 * Every overlay is drawn from these positions and never from picture pixels.
 */
export interface CampusScene {
  metresPerUnit: number
  start: ScenePoint
  streets: ScenePoint[][]
  /** Whether cars use the street in one direction only. */
  oneWay: boolean[]
  landmarks: Record<string, ScenePoint>
  doors: Record<string, ScenePoint>
  areas: Record<string, { centre: ScenePoint; outline: ScenePoint[]; gateway: ScenePoint }>
  driving: Record<string, ScenePoint[]>
  /** Keyed by `destinationId|areaId`. */
  walking: Record<string, ScenePoint[]>
  /** Spaces of Faculty zone A with an illustrative sensor in each. */
  closeUp: { gateway: ScenePoint; sensors: ScenePoint[]; bay: ScenePoint[]; focusSensor: ScenePoint }
}

/**
 * One camera position: a still rendered from the 3D campus, with the matrix it
 * was shot with, so every overlay fits the picture.
 */
export interface Viewpoint {
  id: string
  width: number
  height: number
  matrix: CameraMatrix
  image: { src: string; srcSet: string; thumb?: string; alt: string }
  /** Same camera at dusk, where a still exists. */
  dusk?: string
  /** Same camera without trees, where a still exists. */
  bare?: string
  /** Route and street positions behind a building, keyed by `x,y`. */
  hidden: ReadonlySet<string>
  /** Whether the whole campus is in shot. */
  wide: boolean
  /** How much larger than life roads and cars are drawn. */
  symbol: number
}

export type CampusLayerId =
  | 'labels'
  | 'parking'
  | 'vehicles'
  | 'driving'
  | 'walking'
  | 'sensors'
  | 'connectivity'
  | 'occupancy'
  | 'landscaping'

export type CampusLayers = Record<CampusLayerId, boolean>

export type CampusViewMode = 'overview' | 'landmark' | 'parking' | 'bay' | 'route' | 'street' | 'aerial'
