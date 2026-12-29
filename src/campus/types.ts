/** Contracts between the campus scene, whatever draws it, and the interface on top. */

/** Scene position: east, north and height, in scene units. */
export type ScenePoint = readonly [x: number, y: number, z?: number]

/** Three rows that take a scene position to picture pixels, before dividing by depth. */
export type CameraMatrix = readonly (readonly number[])[]

/**
 * The campus as data. Phase 7 supplies one built from verified coordinates.
 * Every overlay is drawn from these positions and never from picture pixels.
 */
export interface CampusScene {
  /** True while the layout is invented. The interface then labels it as conceptual. */
  conceptual: boolean
  metresPerUnit: number
  start: ScenePoint
  streets: ScenePoint[][]
  landmarks: Record<string, ScenePoint>
  doors: Record<string, ScenePoint>
  areas: Record<string, { centre: ScenePoint; outline: ScenePoint[]; gateway: ScenePoint }>
  driving: Record<string, ScenePoint[]>
  /** Keyed by `destinationId|areaId`. */
  walking: Record<string, ScenePoint[]>
  /** The separate close-up set: one stretch of bays with a sensor in each. */
  closeUp: { gateway: ScenePoint; sensors: ScenePoint[]; bay: ScenePoint[]; focusSensor: ScenePoint }
}

/**
 * One camera position. Today it is a rendered still with the matrix it was shot
 * with. A live Three.js camera can provide the same matrix every frame, and the
 * overlays keep working.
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
  /** Street positions with a clear line of sight, keyed by `x,y`. */
  hidden: ReadonlySet<string>
  /** Whether the whole campus is in shot. */
  wide: boolean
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
