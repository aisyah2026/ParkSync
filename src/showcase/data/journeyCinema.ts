import type { Scenario } from '../types'

/**
 * Sprint 3: the cinematic 3D presentation scenario (Checkpoints 3B/3C).
 *
 * One reproducible FSKTM driver journey rendered by the actual interactive
 * 3D campus (CampusScene3D) inside the approved Director Mode interface.
 * The story has nine timeline scenes.
 *
 * Occupancy figures are SIMULATED demonstration values, like every scenario.
 * The guided vehicle's arrival at the alternative is part of the scripted
 * timeline (scene 7), applied through the canonical scenario controller —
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
  seconds: 92,
  clock: 620,
  traffic: 0.5,
  destinationId: 'fsktm',
  areaId: 'demo-faculty-a',
  alternativeId: 'demo-kk10',
  // Lengths of the routes drawn in 3D, rounded to 10 m. The drive to KK10 starts at
  // Faculty zone A. UM Central is only listed, and its walk is an estimate over
  // mapped roads and paths.
  trips: {
    'demo-faculty-a': { walkMetres: 70, driveMetres: 1370, driveMinutes: 4 },
    'demo-kk10': { walkMetres: 530, driveMetres: 460, driveMinutes: 2 },
    'demo-um-central': { walkMetres: 1400, driveMetres: 1110, driveMinutes: 4 },
  },
  thumb: 'overview',
  role: 'student',
  vehicle: 'car',
  scenes: [
    // Scene 1 — campus introduction.
    {
      at: 0,
      title: 'A smarter campus',
      caption: 'ParkSync: a simulated smart parking information system for Universiti Malaya. Every figure in this presentation is simulated.',
      shot: { preset: 'cinematic3d' },
      phone: 'map',
    },
    // Scene 2 — the driver searches for FSKTM.
    {
      at: 8,
      title: 'The driver searches',
      caption: 'A student opens ParkSync and searches for the Faculty of Computer Science and Information Technology.',
      shot: { preset: 'cinematic3d' },
      event: { kind: 'driver', text: 'Destination: FSKTM (search)' },
      phone: 'search',
    },
    // Scene 3 — recommendation: Faculty zone A, availability and walking distance.
    {
      at: 16,
      title: 'A recommended area',
      caption: 'ParkSync suggests Faculty zone A near FSKTM: current availability and walking distance, matched to the student role.',
      shot: { preset: 'cinematic3d' },
      areaId: 'demo-faculty-a',
      phone: 'recommendation',
      pillar: 'human',
    },
    // Scenes 4+5 — cinematic transition into the 3D campus, then the drive.
    // The guided vehicle follows connected mapped roads and stops in a space.
    {
      at: 24,
      title: 'Guided to a space',
      caption: 'The 3D campus takes over: a guided vehicle follows campus roads toward Faculty zone A. Routing is illustrative, not GPS-verified navigation.',
      shot: { preset: 'cinematic3d' },
      areaId: 'demo-faculty-a',
      route: { kind: 'driving', areaId: 'demo-faculty-a', from: 0, to: 1 },
      phone: 'navigate',
    },
    // Scene 6 — sensor detection + cloud transmission at the recommended bay.
    // The arrival is scripted here through the canonical store: the facility
    // count and the campus total drop by exactly one, once.
    {
      at: 40,
      title: 'The sensor sees the car',
      caption: 'A bay sensor detects the vehicle and sends its reading to the cloud. Faculty zone A and the campus total update together.',
      shot: { preset: 'cinematic3d' },
      areaId: 'demo-faculty-a',
      changes: { 'demo-faculty-a': { occupied: 37 } },
      event: { kind: 'sensor', text: 'Vehicle detected — Faculty zone A: 43 free (simulated)' },
      phone: 'parked',
    },
    // The recommended area fills, and ParkSync offers verified alternatives.
    {
      at: 52,
      title: 'Full, with a way out',
      caption: 'Faculty zone A fills completely. ParkSync shows the change and offers verified alternatives, and the driver chooses the KK10 parking area.',
      shot: { preset: 'cinematic3d' },
      areaId: 'demo-faculty-a',
      changes: { 'demo-faculty-a': 'full' },
      event: { kind: 'parking', text: 'Faculty zone A is full (simulated), alternatives offered' },
      phone: 'full',
      pillar: 'resilience',
    },
    // A second drive with its own route, from Faculty zone A to KK10.
    {
      at: 60,
      title: 'A new route',
      caption: 'Directions change straight away. The driver follows the campus road from Faculty zone A to the KK10 parking area.',
      shot: { preset: 'cinematic3d' },
      areaId: 'demo-kk10',
      route: { kind: 'driving', areaId: 'demo-kk10', from: 0, to: 1 },
      phone: 'navigate',
    },
    // Exactly one arrival at KK10 (58 to 59), then the walk from KK10 to FSKTM.
    {
      at: 70,
      title: 'Parked, and on foot to FSKTM',
      caption: 'The driver parks at KK10, which now has one space fewer. Walking directions continue along the road to FSKTM.',
      shot: { preset: 'cinematic3d' },
      areaId: 'demo-kk10',
      changes: { 'demo-kk10': { occupied: 59 } },
      route: { kind: 'walking', areaId: 'demo-kk10', from: 0, to: 1 },
      event: { kind: 'data', text: 'KK10: one arrival, 11 free (simulated)' },
      phone: 'walk',
    },
    // Scene 10 — closing overview.
    {
      at: 84,
      title: 'Real-time availability, intelligent directions',
      caption: 'Live simulated availability and parking guidance across the whole campus — that is the ParkSync idea.',
      shot: { preset: 'cinematic3d' },
      phone: 'arrived',
      pillar: 'sustainability',
    },
  ],
}
