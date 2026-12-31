import type { Scenario } from '../types'

/**
 * Sprint 3: the cinematic 3D presentation scenario (Checkpoints 3B/3C).
 *
 * One reproducible FSKTM driver journey rendered by the actual interactive
 * 3D campus (CampusScene3D) inside the approved Director Mode interface.
 * The ten Sprint-3 demonstration scenes are combined into eight timeline
 * scenes; scenes 1 and 10 are single end titles and scenes 9/10 share the
 * arrival composition, per the "combine scenes when time is short" rule.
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
  seconds: 84,
  clock: 620,
  traffic: 0.5,
  destinationId: 'fsktm',
  areaId: 'demo-faculty-a',
  alternativeId: 'demo-um-central',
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
    // Route share 0 → 0.96 by scene end: the guided vehicle follows real
    // campus road geometry (documented illustrative corridor where the road
    // graph is not fully connected).
    {
      at: 24,
      title: 'Guided to a space',
      caption: 'The 3D campus takes over: a guided vehicle follows campus roads toward Faculty zone A. Routing is illustrative, not GPS-verified navigation.',
      shot: { preset: 'cinematic3d' },
      areaId: 'demo-faculty-a',
      route: { kind: 'driving', areaId: 'demo-faculty-a', from: 0, to: 0.96 },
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
    // Scene 8 (demo) — the recommended area fills while the driver is walking.
    // The recommended facility goes full; ParkSync notifies and offers
    // verified alternatives. The driver chooses UM Central lot.
    {
      at: 52,
      title: 'Full — with a way out',
      caption: 'Faculty zone A fills completely on the way there. ParkSync shows the change and offers verified alternatives; the driver chooses UM Central lot.',
      shot: { preset: 'cinematic3d' },
      areaId: 'demo-um-central',
      changes: { 'demo-faculty-a': 'full' },
      event: { kind: 'parking', text: 'Faculty zone A is full (simulated) — alternatives offered' },
      phone: 'full',
      pillar: 'resilience',
    },
    // Scene 9 — arrival at the alternative and the walk to FSKTM.
    // The alternative leg replays the same guided-vehicle system toward
    // UM Central (count-only facility: aggregate simulated counts only,
    // no invented bay recommendations), then walking directions appear.
    {
      at: 64,
      title: 'Arriving at the alternative',
      caption: 'The driver reaches UM Central lot. One more simulated arrival is counted there, then directions continue on foot to FSKTM.',
      shot: { preset: 'cinematic3d' },
      areaId: 'demo-um-central',
      changes: { 'demo-um-central': { occupied: 76 } },
      route: { kind: 'walking', areaId: 'demo-um-central', from: 0, to: 0.9 },
      event: { kind: 'data', text: 'UM Central lot: 44 free (simulated)' },
      phone: 'walk',
    },
    // Scene 10 — closing overview.
    {
      at: 76,
      title: 'Real-time availability, intelligent directions',
      caption: 'Live simulated availability and parking guidance across the whole campus — that is the ParkSync idea.',
      shot: { preset: 'cinematic3d' },
      phone: 'arrived',
      pillar: 'sustainability',
    },
  ],
}
