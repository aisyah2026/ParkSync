import type { ScenarioTrips } from '../hooks/ParkingScenarioContext'
import type { UserRole, VehicleType } from '../types'

export type ScenarioId = 'normal' | 'peak' | 'full' | 'sensor' | 'iot' | 'journey' | 'compare' | 'cinema'

export type CameraPresetId = 'aerial' | 'isometric' | 'landmark' | 'area' | 'follow' | 'street' | 'bay' | 'sensor' | 'flythrough' | 'cinematic3d'

export interface CameraShot {
  preset: CameraPresetId
  /** Destination id for the landmark orbit, area id for the parking close-up. */
  target?: string
  /** Camera move of the 3D scenario over the whole scene. Pairs run from the start to the end. */
  move?: {
    /** Place where the camera starts, before it travels to `target`. */
    from?: string
    /** Multiplies the usual distance. */
    zoom?: [number, number]
    /** Degrees around the subject. */
    turn?: [number, number]
    /** Camera height for each metre of horizontal distance. */
    slope?: number
  }
}

/** A staged change to one area. Anything not listed keeps the shared figure. */
export type AreaChange = { occupied: number } | { share: number } | 'full' | 'unverified'

export type FlowStage = 0 | 1 | 2 | 3 | 4 | 5

export type PhoneScreen =
  | 'search' | 'map' | 'update' | 'recommendation' | 'bay' | 'navigate' | 'full' | 'unverified' | 'parked' | 'walk' | 'arrived'

export type Pillar = 'human' | 'sustainability' | 'resilience'

/** One scene of a scenario. Everything on screen follows from the scene that is playing. */
export interface Scene {
  /** Start, in seconds. */
  at: number
  title: string
  /** One or two short sentences, shown as the caption. */
  caption: string
  shot: CameraShot
  /** Merged over the changes of earlier scenes. */
  changes?: Record<string, AreaChange>
  /**
   * Seconds over which `changes` happen, one vehicle at a time. The last one
   * lands at the end, and only then is `event` reported. Without it, both
   * happen when the scene starts.
   */
  over?: number
  /** Another driver's car arrives at `areaId` during `over`. Drawn in 3D only; the count comes from `changes`. */
  visitor?: boolean
  /** Area shown on the information overlay. */
  areaId?: string
  route?: { kind: 'driving' | 'walking'; areaId: string; from?: number; to?: number }
  /** What the close-up sensor reports. */
  detection?: 'free' | 'occupied' | 'offline'
  /** Line for the event list, when a sensor or a parking event happens here. */
  event?: { kind: 'parking' | 'sensor' | 'data' | 'driver'; text: string }
  flow?: FlowStage
  phone?: PhoneScreen
  pillar?: Pillar
}

/**
 * A scenario is plain data. Phase 8 can run the same definition through the
 * simulation engine: `changes` become events, `shot` becomes a camera move.
 */
export interface Scenario {
  id: ScenarioId
  number: number
  name: string
  summary: string
  seconds: number
  /** Minutes after midnight. */
  clock: number
  /** 0 to 1. */
  traffic: number
  destinationId: string
  areaId: string
  /** Area the driver goes to when it is not the first choice. */
  alternativeId?: string
  /**
   * Trip figures and choices for this scenario only, measured on the mapped
   * campus. Without them the shared figures of the conceptual map apply.
   */
  trips?: ScenarioTrips
  role: UserRole
  vehicle: VehicleType
  thumb: string
  scenes: Scene[]
}

export type OverlayId = 'brand' | 'title' | 'caption' | 'availability' | 'phone' | 'labels' | 'sensors' | 'route' | 'industry' | 'disclosure'
/** One switch for each overlay. A saved set, such as a cinematic preset, is a value of this type. */
export type OverlaySet = Record<OverlayId, boolean>
export type TrackId = 'camera' | 'vehicles' | 'parking' | 'sensors' | 'data' | 'app' | 'transitions' | 'text'
