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
    /** Camera height for each metre of horizontal distance. A pair runs from the start to the end. */
    slope?: number | [number, number]
    /** Frames one parking space of `target`, from this many metres away. */
    bay?: [number, number]
    /** Height of the point looked at, in metres. */
    lift?: [number, number]
    /** Behind the traveller: metres back, metres up, and metres looked ahead. */
    chase?: { back: [number, number]; up: [number, number]; ahead?: [number, number] }
  }
}

/** A staged change to one area. Anything not listed keeps the shared figure. */
export type AreaChange = { occupied: number } | { share: number } | 'full' | 'unverified' | 'recovered'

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
  /** The driver picks this area on the phone, a number of seconds into the scene. */
  choice?: { areaId: string; after: number }
  /** Area shown on the information overlay. */
  areaId?: string
  route?: { kind: 'driving' | 'walking'; areaId: string; from?: number; to?: number; /** Starts where the driver heard that the first area is full. */ detour?: boolean }
  /** What the close-up sensor reports. */
  detection?: 'free' | 'occupied' | 'offline'
  /** Line for the event list, when a sensor or a parking event happens here. */
  event?: { kind: 'parking' | 'sensor' | 'data' | 'driver'; text: string }
  flow?: FlowStage
  phone?: PhoneScreen
  pillar?: Pillar
}

/**
 * One detected arrival, step by step, for the 3D effects. The count itself
 * changes through `changes`; `counted` is that same moment. Times are seconds
 * from the start of the scenario.
 */
export interface Detection {
  areaId: string
  /** Whose car: the guided driver's, or that of another driver, who drives in just before. */
  by: 'guided' | 'other'
  /** The car stands in its space and the sensor detects it. */
  at: number
  /** The reading leaves the sensor for the gateway, reaches the cloud, and is processed. */
  sent: number
  cloud: number
  counted: number
  /** The effects end. */
  until: number
}

/**
 * A scenario is plain data. The simulation engine replays
 * it: `changes` become events, and `shot` picks the picture or camera move.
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
   * campus. Without them the figures of the driver app apply.
   */
  trips?: ScenarioTrips
  /** Detections shown in detail by the 3D scenario. */
  detections?: Detection[]
  role: UserRole
  vehicle: VehicleType
  thumb: string
  scenes: Scene[]
}

export type OverlayId = 'brand' | 'title' | 'caption' | 'availability' | 'phone' | 'labels' | 'sensors' | 'route' | 'industry' | 'disclosure'
/** One switch for each overlay. A saved set, such as a cinematic preset, is a value of this type. */
export type OverlaySet = Record<OverlayId, boolean>
export type TrackId = 'camera' | 'vehicles' | 'parking' | 'sensors' | 'data' | 'app' | 'transitions' | 'text'
