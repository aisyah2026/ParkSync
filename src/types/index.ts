/**
 * ParkSync shared domain types.
 * Foundational only — algorithms (recommendation, prediction, routing,
 * sensor logic) are intentionally NOT implemented in Part 6A.
 */

/* ---------- User & vehicle ---------- */

export type UserRole = 'student' | 'staff' | 'visitor'
export type VehicleType = 'car' | 'motorcycle'

/* ---------- Geography ---------- */

export interface Coordinates {
  /** Latitude in decimal degrees (WGS84). */
  latitude: number
  /** Longitude in decimal degrees (WGS84). */
  longitude: number
}

/**
 * A named point of interest on campus (building, faculty, college, gate…).
 * Coordinates are optional for now so placeholder data can be used until
 * verified geographical data is supplied.
 */
export interface CampusLocation {
  id: string
  name: string
  /** e.g. 'faculty' | 'residential-college' | 'admin' | 'sports' | 'gate' */
  category: string
  coordinates?: Coordinates
  /** Nearby parking zone ids — populated later with real geography. */
  nearbyParkingZoneIds?: string[]
}

/* ---------- Parking domain ---------- */

export type ParkingStatus =
  | 'available'
  | 'occupied'
  | 'reserved'
  | 'restricted'
  | 'unknown'
  /** Sensor data is stale/unverified — must NOT be treated as vacant. */
  | 'unverified'

export type ParkingPermission = 'student' | 'staff' | 'visitor' | 'any' | 'motorcycle-only'

export type ParkingZoneKind =
  | 'faculty'
  | 'residential-college'
  | 'outdoor-lot'
  | 'roadside'
  | 'motorcycle'

export interface ParkingZone {
  id: string
  name: string
  kind: ParkingZoneKind
  /** Zones may report aggregate occupancy without per-bay detail. */
  totalBays: number
  occupiedBays: number
  status: ParkingStatus
  permissions: ParkingPermission[]
  coordinates?: Coordinates
  /** True when per-bay detail exists; false for aggregate-only zones. */
  hasBayLevelData: boolean
}

export interface ParkingBay {
  id: string
  zoneId: string
  /** Human-facing label, e.g. "A-12". */
  label: string
  status: ParkingStatus
  vehicleTypes: VehicleType[]
  permissions: ParkingPermission[]
  coordinates?: Coordinates
}

/* ---------- IoT sensing (simulation context only) ---------- */

export type SensorType = 'ultrasonic' | 'geomagnetic' | 'camera'

export type SensorStatus = 'online' | 'offline' | 'degraded' | 'unverified'

export interface OccupancyEvent {
  id: string
  /** Bay id, or zone id for aggregate-level events. */
  targetId: string
  /** 'bay' when targetId is a bay, 'zone' when aggregate. */
  level: 'bay' | 'zone'
  eventType: 'arrival' | 'departure'
  vehicleType?: VehicleType
  /** Epoch millis; simulation clock may differ from real time. */
  timestamp: number
  sensorType?: SensorType
  sensorStatus?: SensorStatus
  /** True when the reading is not yet confirmed by a healthy sensor. */
  unverified: boolean
}

export interface ParkingPrediction {
  zoneId: string
  targetTime: number
  /** Estimated occupancy 0..1. */
  predictedOccupancy: number
  confidence: number
  /** e.g. 'peak-hour' | 'arrival-rate' — models implemented in a later part. */
  model: string
}

export interface ParkingRecommendation {
  zoneId: string
  /** Recommended bay when bay-level data exists. */
  bayId?: string
  score: number
  reasons: string[]
  /** Walking distance in metres from zone to the selected destination. */
  walkingDistanceMeters: number
}

export interface NavigationRoute {
  id: string
  mode: 'driving' | 'walking'
  destinationId: string
  /** Ordered polyline of coordinates. */
  waypoints: Coordinates[]
  distanceMeters: number
  durationSeconds: number
}

/* ---------- Simulation ---------- */

export interface SimulationScenario {
  id: string
  name: string
  description: string
  /** Placeholder for later scenario configuration (IoT scenarios, etc.). */
  config?: Record<string, unknown>
}

export type SimulationStateStatus = 'idle' | 'running' | 'paused'

export interface SimulationState {
  status: SimulationStateStatus
  scenarioId: string | null
  /** Simulation speed multiplier (1 = real time). */
  speed: number
}
