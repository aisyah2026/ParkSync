import type { TravelState } from './CampusScene3D'
import type { IotSteps } from './IotEffects'
import { drivenPath, poseAt, type ScriptedJourney } from './demoVehicle'

/**
 * The demonstration on the campus page, in three parts that never overlap:
 * the drive, the sensor story at the parked car, and the walk. The effects
 * belong to the second part only, so nothing covers the walking route.
 */
export interface DemoProgress {
  /** Metres travelled, first by car and then on foot. */
  metres: number
  /** Seconds spent at the parked car. */
  parked: number
}

export const DEMO_START: DemoProgress = { metres: 0, parked: 0 }
/** Seconds of the short information flow on the campus page. */
export const DEMO_STEPS: IotSteps = { sent: 0.8, cloud: 2, counted: 3.4 }
/** The sensor story ends here, a moment after the new count shows. */
export const PARKED_SECONDS = DEMO_STEPS.counted + 2.4
const DRIVE_SPEED = 90 // metres a second, a compressed demonstration pace
const WALK_SPEED = 12

export function advanceDemo(journey: ScriptedJourney, { metres, parked }: DemoProgress, seconds: number): DemoProgress {
  const drive = journey.drive.lengthM
  if (metres < drive) return { metres: Math.min(drive, metres + seconds * DRIVE_SPEED), parked }
  if (parked < PARKED_SECONDS) return { metres, parked: Math.min(PARKED_SECONDS, parked + seconds) }
  return { metres: Math.min(drive + journey.walk.lengthM, metres + seconds * WALK_SPEED), parked }
}

export const demoFinished = (journey: ScriptedJourney, { metres }: DemoProgress) => metres >= journey.drive.lengthM + journey.walk.lengthM
/** The count changes once the reading has been processed. */
export const demoCounted = ({ parked }: DemoProgress) => parked >= DEMO_STEPS.counted

export function demoTravel(journey: ScriptedJourney, { metres, parked }: DemoProgress): TravelState {
  const arrived = metres >= journey.drive.lengthM
  const sensing = arrived && parked < PARKED_SECONDS
  const drive = Math.min(1, metres / Math.max(1, journey.drive.lengthM))
  const walk = Math.max(0, (metres - journey.drive.lengthM) / Math.max(1, journey.walk.lengthM))
  return {
    route: sensing ? null : arrived ? { leg: journey.walk, share: walk, kind: 'walking' } : { leg: journey.drive, share: drive, kind: 'driving' },
    car: poseAt(drivenPath(journey.drive), drive),
    walker: arrived && !sensing ? poseAt(journey.walk.path, walk, 1) : null,
    visitor: null,
    follow: !sensing,
    watchId: sensing ? journey.facilityId : null,
    sensingId: sensing ? journey.facilityId : null,
    sensed: sensing ? { at: drivenPath(journey.drive).at(-1)!, since: parked, steps: DEMO_STEPS } : null,
  }
}
