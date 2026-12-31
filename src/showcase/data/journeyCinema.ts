import type { Scenario } from '../types'

/**
 * Sprint 3: the cinematic 3D presentation scenario (Checkpoints 3B/3C).
 *
 * One reproducible FSKTM driver journey rendered by the actual interactive
 * 3D campus (CampusScene3D) inside the approved Director Mode interface.
 * The recommended area fills while the driver is still on the way, so the
 * driver is redirected on the road and never parks there first.
 *
 * Occupancy figures are SIMULATED demonstration values, like every scenario.
 * Every change in a count is one arrival event with its own time (`over`),
 * including the guided car at KK10, applied through the canonical scenario controller —
 * never through a separate visual counter. `route` shares drive the guided
 * vehicle and the navigation reveal in lockstep with the playhead, so pause,
 * seek, restart and page changes are all deterministic: parking events
 * happen exactly once per replay position.
 *
 * The scenario is a plain data definition like the seven 2D scenarios: the
 * shot preset `cinematic3d` routes the viewport to the 3D renderer, while
 * the same deterministic replay drives availability in the phone overlay
 * and the presentation figures.
 */
export const journeyCinemaScenario: Scenario = {
  id: 'cinema',
  number: 8,
  name: 'Cinematic 3D journey',
  summary: 'The complete FSKTM driver story in the interactive 3D campus, from search to arrival.',
  seconds: 116,
  clock: 620,
  traffic: 0.5,
  destinationId: 'fsktm',
  areaId: 'demo-faculty-a',
  alternativeId: 'demo-kk10',
  // Lengths of the routes drawn in 3D, rounded to 10 m. The drive to KK10 starts
  // where the driver is redirected. UM Central is only listed, and its walk is an estimate over
  // mapped roads and paths.
  trips: {
    'demo-faculty-a': { walkMetres: 70, driveMetres: 1380, driveMinutes: 4 },
    'demo-kk10': { walkMetres: 540, driveMetres: 810, driveMinutes: 2 },
    'demo-um-central': { walkMetres: 1400, driveMetres: 1110, driveMinutes: 4 },
  },
  thumb: 'overview',
  role: 'student',
  vehicle: 'car',
  // The other driver's arrival is shown step by step, the guided driver's in short.
  detections: [
    { areaId: 'demo-faculty-a', by: 'other', at: 45, sent: 49, cloud: 53, counted: 58, until: 62.6 },
    { areaId: 'demo-kk10', by: 'guided', at: 86.5, sent: 87.3, cloud: 88.6, counted: 90, until: 93 },
  ],
  scenes: [
    // A busy period first, so the recommended area starts nearly full: 36 to 76 occupied, one event each.
    {
      at: 0,
      title: 'A busy morning at UM',
      caption: 'Cars arrive one by one at Faculty zone A, shown speeded up. Every figure in this ParkSync presentation is simulated.',
      shot: { preset: 'cinematic3d', target: 'demo-faculty-a', move: { from: 'campus', zoom: [1, 1.05], turn: [-22, 0], slope: [0.6, 0.62] } },
      areaId: 'demo-faculty-a',
      changes: { 'demo-faculty-a': { occupied: 76 } },
      over: 10,
      event: { kind: 'parking', text: '40 arrivals at Faculty zone A, 4 free (simulated)' },
      phone: 'map',
    },
    {
      at: 12,
      title: 'The driver searches',
      caption: 'At UM Central, a student opens ParkSync and searches for the Faculty of Computer Science and Information Technology.',
      shot: { preset: 'cinematic3d', target: 'umcentral', move: { zoom: [0.72, 0.42], turn: [172, 140], slope: 0.4 } },
      event: { kind: 'driver', text: 'Destination: FSKTM (search)' },
      phone: 'search',
    },
    // From the search to the place itself, in one flight.
    {
      at: 19,
      title: 'A recommended area',
      caption: 'ParkSync suggests Faculty zone A. It has few spaces left, but it is the closest area that suits a student.',
      shot: { preset: 'cinematic3d', target: 'demo-faculty-a', move: { from: 'fsktm', zoom: [1.15, 0.82], turn: [-14, 8], slope: [0.7, 0.6] } },
      areaId: 'demo-faculty-a',
      phone: 'recommendation',
      pillar: 'human',
    },
    // The first part of the drive. Three more cars arrive meanwhile: 76 to 79.
    {
      at: 27,
      title: 'On the way',
      caption: 'The driver follows campus roads towards Faculty zone A. Three other cars arrive there first. The route is illustrative.',
      shot: { preset: 'cinematic3d', move: { chase: { back: [120, 25], up: [96, 9.5], ahead: [30, 16] }, turn: [26, 0] } },
      areaId: 'demo-faculty-a',
      changes: { 'demo-faculty-a': { occupied: 79 } },
      over: 10,
      route: { kind: 'driving', areaId: 'demo-faculty-a', from: 0, to: 0.44 },
      event: { kind: 'parking', text: '3 arrivals at Faculty zone A, 1 free (simulated)' },
      phone: 'navigate',
    },
    // The dedicated sensor sequence: one arrival, from the space to the app. The guided car is still on the road.
    {
      at: 39.5,
      title: 'The last free space',
      caption: 'Another driver gets there first. As the car stops, an illustrative sensor in the space detects it.',
      shot: { preset: 'cinematic3d', target: 'demo-faculty-a', move: { bay: [46, 21], turn: [22, -10], slope: [0.75, 0.5], lift: [0, 1] } },
      areaId: 'demo-faculty-a',
      route: { kind: 'driving', areaId: 'demo-faculty-a', from: 0.44, to: 0.48 },
      event: { kind: 'sensor', text: 'Vehicle detected at Faculty zone A (simulated)' },
      over: 5.5,
      phone: 'navigate',
    },
    {
      at: 48.8,
      title: 'From the space to the cloud',
      caption: 'The reading travels to a gateway beside the car park and on to the cloud, where it is checked. This is a simulation.',
      shot: { preset: 'cinematic3d', target: 'demo-faculty-a', move: { bay: [58, 80], turn: [-10, 8], slope: [0.34, 0.24], lift: [5, 16] } },
      areaId: 'demo-faculty-a',
      route: { kind: 'driving', areaId: 'demo-faculty-a', from: 0.48, to: 0.51 },
      event: { kind: 'data', text: 'Reading sent through the gateway' },
      phone: 'navigate',
    },
    // The one event of this arrival: 79 to 80. The label, the panel and the phone all read it from the simulation.
    {
      at: 56,
      title: 'One update, everywhere',
      caption: 'The count drops to zero. The map and the driver’s app change at the same moment.',
      shot: { preset: 'cinematic3d', target: 'demo-faculty-a', move: { bay: [84, 92], turn: [8, 18], slope: [0.32, 0.46], lift: [15, 11] } },
      areaId: 'demo-faculty-a',
      changes: { 'demo-faculty-a': 'full' },
      over: 2,
      route: { kind: 'driving', areaId: 'demo-faculty-a', from: 0.51, to: 0.54 },
      event: { kind: 'parking', text: 'Faculty zone A is full, 0 free (simulated)' },
      phone: 'update',
    },
    {
      at: 63,
      title: 'Told before arriving',
      caption: 'The driver is still on the road when ParkSync reports that Faculty zone A is full. It offers areas with space, and the driver chooses KK10.',
      shot: { preset: 'cinematic3d', move: { chase: { back: [30, 170], up: [15, 150], ahead: [-3, 130] }, turn: [-24, 0] } },
      areaId: 'demo-faculty-a',
      route: { kind: 'driving', areaId: 'demo-faculty-a', from: 0.54, to: 0.6 },
      choice: { areaId: 'demo-kk10', after: 5.5 },
      event: { kind: 'driver', text: 'Driver notified, alternatives offered' },
      phone: 'full',
      pillar: 'resilience',
    },
    // A new route from the car's position. It never reaches Faculty zone A.
    {
      at: 73,
      title: 'A new route',
      caption: 'Directions change from the car’s position. The driver now follows the campus road to the KK10 parking area.',
      shot: { preset: 'cinematic3d', move: { chase: { back: [170, 30], up: [150, 13], ahead: [130, 14] }, turn: [0, 0] } },
      areaId: 'demo-kk10',
      route: { kind: 'driving', areaId: 'demo-kk10', from: 0, to: 1 },
      phone: 'navigate',
    },
    // Exactly one arrival at KK10: 58 to 59.
    {
      at: 86,
      title: 'Parked at KK10',
      caption: 'The driver parks. The sensor reports one arrival, and KK10 goes from 12 free spaces to 11.',
      shot: { preset: 'cinematic3d', target: 'demo-kk10', move: { bay: [50, 88], turn: [-8, 10], slope: [0.55, 0.3], lift: [5, 18] } },
      areaId: 'demo-kk10',
      changes: { 'demo-kk10': { occupied: 59 } },
      over: 4,
      event: { kind: 'sensor', text: 'Vehicle detected at KK10, 11 free (simulated)' },
      phone: 'parked',
    },
    {
      at: 93,
      title: 'On foot to FSKTM',
      caption: 'Walking directions continue from KK10 along the campus road to the faculty.',
      shot: { preset: 'cinematic3d', move: { chase: { back: [34, 24], up: [19, 12], ahead: [6, 9] }, turn: [28, -12] } },
      areaId: 'demo-kk10',
      route: { kind: 'walking', areaId: 'demo-kk10', from: 0, to: 1 },
      phone: 'walk',
    },
    {
      at: 105,
      title: 'Real-time availability, intelligent directions',
      caption: 'Simulated live availability and guidance, from the first search to the faculty door.',
      shot: { preset: 'cinematic3d', target: 'campus', move: { from: 'fsktm', zoom: [0.5, 0.95], turn: [-12, 16], slope: [0.55, 0.62] } },
      phone: 'arrived',
      pillar: 'sustainability',
    },
  ],
}
