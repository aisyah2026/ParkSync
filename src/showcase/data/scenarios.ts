import { detourTo, driveOf, walkOf } from '../../campus/data/scene'
import type { AreaChange, Scenario } from '../types'
import { journeyCinemaScenario } from './journeyCinema'

/** Fills every car park to at least this share. Used to stage busier hours. */
const crowd = (share: number, except: Record<string, AreaChange> = {}): Record<string, AreaChange> => ({
  'demo-faculty-a': { share }, 'demo-um-central': { share: share - 0.05 }, 'demo-dtc-loop': { share: share + 0.06 }, 'demo-kk10': { share: share + 0.05 },
  'demo-chancellery-court': { share: share + 0.02 }, 'demo-kk2': { share: share - 0.08 }, 'demo-ppum': { share: share + 0.04 }, 'demo-sports': { share: share - 0.22 },
  'demo-moto-central': { share: share - 0.06 }, 'demo-moto-fsktm': { share }, 'demo-moto-north': { share: share - 0.1 },
  ...except,
})

/** Trip figures after a change of plan: the drive starts where the driver heard that Faculty zone A is full. */
const trip = (areaId: string, route = areaId) => { const metres = driveOf(route)!.metres; return { walkMetres: walkOf('fsktm', areaId)!.metres, driveMetres: metres, driveMinutes: Math.round(metres / 400) + 1 } }
const detourTrips = { 'demo-faculty-a': trip('demo-faculty-a'), 'demo-kk10': trip('demo-kk10', detourTo('demo-kk10')), 'demo-um-central': trip('demo-um-central') }

const driver = { role: 'student', vehicle: 'car' } as const

/**
 * The seven demonstration scenarios. All figures are staged for illustration.
 * They come from no survey, sensor or measurement.
 */
export const scenarios: Scenario[] = [
  {
    id: 'normal', number: 1, name: 'Normal operation', summary: 'Ordinary traffic, with counts that follow every arrival and departure.',
    seconds: 32, clock: 620, traffic: 0.5, destinationId: 'umcentral', areaId: 'demo-um-central', thumb: 'overview', ...driver,
    scenes: [
      { at: 0, title: 'A regular day', caption: 'Cars come and go. ParkSync keeps every count up to date.', shot: { preset: 'aerial' }, phone: 'map' },
      { at: 8, title: 'A car arrives', caption: 'One more space is taken at UM Central lot.', shot: { preset: 'area', target: 'demo-um-central' }, areaId: 'demo-um-central', changes: { 'demo-um-central': { occupied: 69 } }, event: { kind: 'parking', text: 'Arrival at UM Central lot' }, phone: 'update' },
      { at: 16, title: 'A car leaves', caption: 'Its space is free for the next driver within moments.', shot: { preset: 'area', target: 'demo-dtc-loop' }, areaId: 'demo-dtc-loop', changes: { 'demo-dtc-loop': { occupied: 49 } }, event: { kind: 'parking', text: 'Departure from DTC loop' }, phone: 'update' },
      { at: 24, title: 'The whole campus, current', caption: 'Drivers check before they set off, not after they arrive.', shot: { preset: 'isometric' }, event: { kind: 'sensor', text: 'All other areas report as normal' }, phone: 'recommendation', pillar: 'human' },
    ],
  },
  {
    id: 'peak', number: 2, name: 'Peak hour', summary: 'Demand climbs, spaces run low and the suggestion adapts.',
    seconds: 36, clock: 510, traffic: 0.7, destinationId: 'fsktm', areaId: 'demo-faculty-a', thumb: 'follow', ...driver,
    scenes: [
      { at: 0, title: 'Before the rush', caption: 'At 8:30 most areas still have room.', shot: { preset: 'aerial' }, phone: 'map' },
      { at: 8, title: 'Traffic builds', caption: 'More cars enter the campus, all looking at the same time.', shot: { preset: 'follow' }, changes: crowd(0.62), event: { kind: 'parking', text: 'Arrivals increase across campus' }, phone: 'recommendation' },
      { at: 16, title: 'Spaces run low', caption: 'Faculty zone A has only a few spaces left.', shot: { preset: 'area', target: 'demo-faculty-a' }, areaId: 'demo-faculty-a', changes: crowd(0.84, { 'demo-faculty-a': { occupied: 75 } }), event: { kind: 'parking', text: 'Faculty zone A is nearly full' }, phone: 'update' },
      { at: 26, title: 'Demand spreads out', caption: 'Seeing the whole campus helps drivers pick an area with room.', shot: { preset: 'isometric' }, areaId: 'demo-sports', event: { kind: 'driver', text: 'Areas with room stand out' }, phone: 'recommendation', pillar: 'sustainability' },
    ],
  },
  {
    id: 'full', number: 3, name: 'Parking full', summary: 'An area fills up on the way there, and the driver picks an alternative.',
    seconds: 40, clock: 545, traffic: 0.6, destinationId: 'fsktm', areaId: 'demo-faculty-a', alternativeId: 'demo-kk10', trips: detourTrips, thumb: 'area-faculty-a', ...driver,
    scenes: [
      { at: 0, title: 'On the way', caption: 'The driver is heading for Faculty zone A.', shot: { preset: 'street' }, areaId: 'demo-faculty-a', route: { kind: 'driving', areaId: 'demo-faculty-a', from: 0.66, to: 0.72 }, changes: { 'demo-faculty-a': { occupied: 77 } }, phone: 'navigate' },
      { at: 8, title: 'The last space goes', caption: 'Another car takes it. Faculty zone A is now full.', shot: { preset: 'area', target: 'demo-faculty-a' }, areaId: 'demo-faculty-a', changes: { 'demo-faculty-a': 'full' }, event: { kind: 'parking', text: 'Faculty zone A is full' }, phone: 'full' },
      { at: 18, title: 'Other areas with space', caption: 'ParkSync shows verified alternatives. It never switches for the driver.', shot: { preset: 'aerial' }, areaId: 'demo-kk10', event: { kind: 'driver', text: 'Alternatives are offered' }, phone: 'full', pillar: 'human' },
      { at: 29, title: 'The driver decides', caption: 'They choose KK10 parking, and the route follows their choice.', shot: { preset: 'aerial' }, areaId: 'demo-kk10', route: { kind: 'driving', areaId: 'demo-kk10', from: 0, to: 1, detour: true }, event: { kind: 'driver', text: 'Driver chose KK10 parking' }, phone: 'navigate', pillar: 'human' },
    ],
  },
  {
    id: 'sensor', number: 4, name: 'Sensor failure', summary: 'Readings stop, checked options appear, and the area returns once its sensors report again.',
    seconds: 48, clock: 640, traffic: 0.45, destinationId: 'fsktm', areaId: 'demo-faculty-a', alternativeId: 'demo-kk10', thumb: 'sensor', ...driver,
    scenes: [
      { at: 0, title: 'Readings arrive as normal', caption: 'Each bay has a sensor that reports whether it is taken.', shot: { preset: 'sensor' }, areaId: 'demo-faculty-a', detection: 'free', phone: 'recommendation' },
      { at: 8, title: 'The sensors go silent', caption: 'Faculty zone A stops sending readings.', shot: { preset: 'bay' }, areaId: 'demo-faculty-a', detection: 'offline', changes: { 'demo-faculty-a': 'unverified' }, event: { kind: 'sensor', text: 'Faculty zone A lost connection' }, phone: 'unverified' },
      { at: 17, title: 'Marked as not verified', caption: 'ParkSync shows a question mark. It never presents an old count as free space.', shot: { preset: 'area', target: 'demo-faculty-a' }, areaId: 'demo-faculty-a', event: { kind: 'data', text: 'Availability marked as not verified' }, phone: 'unverified', pillar: 'resilience' },
      { at: 27, title: 'Verified options instead', caption: 'Areas that still report are offered, and the driver chooses.', shot: { preset: 'aerial' }, areaId: 'demo-kk10', event: { kind: 'driver', text: 'Verified alternatives are offered' }, phone: 'unverified', pillar: 'resilience' },
      { at: 38, title: 'The sensors report again', caption: 'A new reading confirms the count, so Faculty zone A can be recommended once more.', shot: { preset: 'sensor' }, areaId: 'demo-faculty-a', detection: 'free', changes: { 'demo-faculty-a': 'recovered' }, event: { kind: 'sensor', text: 'Faculty zone A is verified again' }, phone: 'recommendation', pillar: 'resilience' },
    ],
  },
  {
    id: 'iot', number: 5, name: 'IoT visualisation', summary: 'Follow one reading from the bay to the driver’s phone.',
    seconds: 48, clock: 620, traffic: 0.4, destinationId: 'fsktm', areaId: 'demo-faculty-a', thumb: 'sensor-car', ...driver,
    scenes: [
      { at: 0, title: 'A car pulls in', caption: 'The sensor in the bay watches the space above it.', shot: { preset: 'sensor' }, detection: 'free', flow: 0, phone: 'map' },
      { at: 8, title: 'The sensor detects it', caption: 'The reading changes from free to taken.', shot: { preset: 'sensor' }, detection: 'occupied', flow: 1, event: { kind: 'sensor', text: 'Vehicle detected in bay' }, phone: 'map' },
      { at: 16, title: 'The reading is sent', caption: 'Each sensor sends its reading to a gateway beside the car park.', shot: { preset: 'bay' }, detection: 'occupied', flow: 2, event: { kind: 'data', text: 'Reading sent to the gateway' }, phone: 'map' },
      { at: 24, title: 'Processed in the cloud', caption: 'Readings from every area are checked and turned into counts.', shot: { preset: 'aerial' }, flow: 3, event: { kind: 'data', text: 'Readings processed in the cloud' }, phone: 'map' },
      { at: 32, title: 'Availability updates', caption: 'Faculty zone A now has one space fewer.', shot: { preset: 'area', target: 'demo-faculty-a' }, areaId: 'demo-faculty-a', changes: { 'demo-faculty-a': { occupied: 37 } }, flow: 4, event: { kind: 'parking', text: 'Faculty zone A: 43 free' }, phone: 'map' },
      { at: 40, title: 'The driver sees it', caption: 'The app shows the new count, ready for the next decision.', shot: { preset: 'landmark', target: 'fsktm' }, areaId: 'demo-faculty-a', flow: 5, event: { kind: 'data', text: 'App updated' }, phone: 'update', pillar: 'human' },
    ],
  },
  {
    id: 'journey', number: 6, name: 'Complete journey', summary: 'One driver, from choosing a destination to the front door.',
    seconds: 56, clock: 620, traffic: 0.5, destinationId: 'fsktm', areaId: 'demo-faculty-a', thumb: 'street', ...driver,
    scenes: [
      { at: 0, title: 'Search', caption: 'The driver looks for the Faculty of Computer Science and Information Technology.', shot: { preset: 'aerial' }, event: { kind: 'driver', text: 'Destination chosen' }, phone: 'search' },
      { at: 8, title: 'Recommendation', caption: 'ParkSync suggests an area that suits their role and vehicle.', shot: { preset: 'landmark', target: 'fsktm' }, areaId: 'demo-faculty-a', phone: 'recommendation', pillar: 'human' },
      { at: 16, title: 'Choose a bay', caption: 'They keep the suggested bay or tap any other free one.', shot: { preset: 'bay' }, areaId: 'demo-faculty-a', detection: 'free', event: { kind: 'driver', text: 'Bay chosen' }, phone: 'bay' },
      { at: 24, title: 'Drive', caption: 'A clear route leads to the entrance.', shot: { preset: 'aerial' }, areaId: 'demo-faculty-a', route: { kind: 'driving', areaId: 'demo-faculty-a', from: 0, to: 0.96 }, phone: 'navigate' },
      { at: 32, title: 'Park', caption: 'The bay fills and the count goes down by one.', shot: { preset: 'area', target: 'demo-faculty-a' }, areaId: 'demo-faculty-a', changes: { 'demo-faculty-a': { occupied: 37 } }, event: { kind: 'sensor', text: 'Vehicle detected in bay' }, phone: 'parked' },
      { at: 40, title: 'Walk', caption: 'Directions carry on, now on foot.', shot: { preset: 'landmark', target: 'fsktm' }, route: { kind: 'walking', areaId: 'demo-faculty-a', from: 0, to: 0.95 }, phone: 'walk' },
      { at: 48, title: 'Arrive', caption: 'At the front door, without circling the campus.', shot: { preset: 'landmark', target: 'fsktm' }, event: { kind: 'driver', text: 'Arrived at the destination' }, phone: 'arrived', pillar: 'sustainability' },
    ],
  },
  {
    id: 'compare', number: 7, name: 'Before and after', summary: 'The same trip, searching by eye and guided by ParkSync.',
    seconds: 40, clock: 545, traffic: 0.6, destinationId: 'fsktm', areaId: 'demo-kk10', thumb: 'aerial', ...driver,
    scenes: [
      { at: 0, title: 'Two drivers, one destination', caption: 'Both set off from the same road. Only one knows where the free spaces are.', shot: { preset: 'aerial' }, changes: { 'demo-faculty-a': 'full', 'demo-dtc-loop': 'full' } },
      { at: 12, title: 'Searching and guided', caption: 'One driver checks area after area. The other goes straight to a space.', shot: { preset: 'aerial' }, event: { kind: 'driver', text: 'Guided driver has parked' } },
      { at: 28, title: 'What could change', caption: 'Less uncertainty for the driver, and potentially less driving.', shot: { preset: 'aerial' }, event: { kind: 'driver', text: 'Searching driver has parked' }, pillar: 'sustainability' },
    ],
  },
  journeyCinemaScenario,
]

/** What a fresh visit to Director Mode opens with. */
export const DEFAULT_SCENARIO = 'cinema'
export const findScenario = (id: string | null) => scenarios.find((item) => item.id === (id ?? DEFAULT_SCENARIO)) ?? scenarios.find((item) => item.id === DEFAULT_SCENARIO)!

/** Six steps of the proposed information flow. */
export const flowStages = [
  { label: 'Vehicle detection', short: 'Detection', note: 'A car enters the bay' },
  { label: 'IoT sensor', short: 'Sensor', note: 'Free becomes taken' },
  { label: 'Communication network', short: 'Network', note: 'Sent through a gateway' },
  { label: 'Cloud processing', short: 'Cloud', note: 'Checked and counted' },
  { label: 'Availability update', short: 'Update', note: 'New count for the area' },
  { label: 'ParkSync app', short: 'App', note: 'The driver sees it' },
] as const
