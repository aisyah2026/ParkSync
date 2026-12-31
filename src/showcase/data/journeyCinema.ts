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
  seconds: 98,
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
    'demo-kk10': { walkMetres: 540, driveMetres: 790, driveMinutes: 2 },
    'demo-um-central': { walkMetres: 1400, driveMetres: 1110, driveMinutes: 4 },
  },
  thumb: 'overview',
  role: 'student',
  vehicle: 'car',
  scenes: [
    // A busy period first, so the recommended area starts nearly full: 36 to 76 occupied, one event each.
    {
      at: 0,
      title: 'A busy morning at UM',
      caption: 'Cars arrive one by one at Faculty zone A, shown speeded up. Every figure in this ParkSync presentation is simulated.',
      shot: { preset: 'cinematic3d', target: 'demo-faculty-a', move: { from: 'chancellery', zoom: [1.05, 1.15], turn: [12, 0], slope: 0.6 } },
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
      shot: { preset: 'cinematic3d', target: 'umcentral', move: { zoom: [0.95, 0.65], turn: [-20, 14], slope: 0.55 } },
      event: { kind: 'driver', text: 'Destination: FSKTM (search)' },
      phone: 'search',
    },
    {
      at: 19,
      title: 'A recommended area',
      caption: 'ParkSync suggests Faculty zone A. It has few spaces left, but it is the closest area that suits a student.',
      shot: { preset: 'cinematic3d', target: 'demo-faculty-a', move: { zoom: [1.1, 0.85], turn: [-6, 8] } },
      areaId: 'demo-faculty-a',
      phone: 'recommendation',
      pillar: 'human',
    },
    // The first part of the drive. Three more cars arrive meanwhile: 76 to 79.
    {
      at: 27,
      title: 'On the way',
      caption: 'The driver follows campus roads towards Faculty zone A. Three other cars arrive there first. The route is illustrative.',
      shot: { preset: 'cinematic3d', move: { zoom: [1.3, 0.85], turn: [22, 0] } },
      areaId: 'demo-faculty-a',
      changes: { 'demo-faculty-a': { occupied: 79 } },
      over: 10,
      route: { kind: 'driving', areaId: 'demo-faculty-a', from: 0, to: 0.44 },
      event: { kind: 'parking', text: '3 arrivals at Faculty zone A, 1 free (simulated)' },
      phone: 'navigate',
    },
    // Another car takes the last space: 79 to 80. The guided car is still on the road.
    {
      at: 39,
      title: 'The last space is taken',
      caption: 'Another car parks. The sensor detects it and sends its reading to the cloud, and the count drops to zero.',
      shot: { preset: 'cinematic3d', target: 'demo-faculty-a', move: { zoom: [1.05, 0.72], turn: [8, -6] } },
      areaId: 'demo-faculty-a',
      changes: { 'demo-faculty-a': 'full' },
      over: 4,
      visitor: true,
      route: { kind: 'driving', areaId: 'demo-faculty-a', from: 0.44, to: 0.55 },
      event: { kind: 'sensor', text: 'Vehicle detected at Faculty zone A, 0 free (simulated)' },
      phone: 'navigate',
    },
    {
      at: 49,
      title: 'Told before arriving',
      caption: 'The driver is still on the road when ParkSync reports that Faculty zone A is full. It offers areas with space, and the driver chooses KK10.',
      shot: { preset: 'cinematic3d', move: { zoom: [0.8, 0.65], turn: [0, 60] } },
      areaId: 'demo-faculty-a',
      route: { kind: 'driving', areaId: 'demo-faculty-a', from: 0.55, to: 0.62 },
      event: { kind: 'driver', text: 'Driver notified, alternatives offered' },
      phone: 'full',
      pillar: 'resilience',
    },
    // A new route from the car's position. It never reaches Faculty zone A.
    {
      at: 57,
      title: 'A new route',
      caption: 'Directions change from the car’s position. The driver now follows the campus road to the KK10 parking area.',
      shot: { preset: 'cinematic3d', move: { zoom: [0.8, 0.95], turn: [20, 0] } },
      areaId: 'demo-kk10',
      route: { kind: 'driving', areaId: 'demo-kk10', from: 0, to: 1 },
      phone: 'navigate',
    },
    // Exactly one arrival at KK10: 58 to 59.
    {
      at: 69,
      title: 'Parked at KK10',
      caption: 'The driver parks. The sensor reports one arrival, and KK10 goes from 12 free spaces to 11.',
      shot: { preset: 'cinematic3d', target: 'demo-kk10', move: { zoom: [1.05, 0.8], turn: [-5, 6] } },
      areaId: 'demo-kk10',
      changes: { 'demo-kk10': { occupied: 59 } },
      over: 1,
      event: { kind: 'sensor', text: 'Vehicle detected at KK10, 11 free (simulated)' },
      phone: 'parked',
    },
    {
      at: 76,
      title: 'On foot to FSKTM',
      caption: 'Walking directions continue from KK10 along the campus road to the faculty.',
      shot: { preset: 'cinematic3d', move: { zoom: [0.75, 0.6], turn: [25, -15] } },
      areaId: 'demo-kk10',
      route: { kind: 'walking', areaId: 'demo-kk10', from: 0, to: 1 },
      phone: 'walk',
    },
    {
      at: 90,
      title: 'Real-time availability, intelligent directions',
      caption: 'Simulated live availability and guidance, from the first search to the faculty door.',
      shot: { preset: 'cinematic3d', target: 'fsktm', move: { zoom: [0.55, 0.85], turn: [-15, 20], slope: 0.65 } },
      phone: 'arrived',
      pillar: 'sustainability',
    },
  ],
}
