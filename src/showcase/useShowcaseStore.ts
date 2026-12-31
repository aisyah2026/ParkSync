import { create } from 'zustand'
import { defaultOverlays } from './data/overlayOptions'
import { projectAreas, projectClock } from '../simulation/selectors'
import { useSimulationStore } from '../simulation/useSimulationStore'
import type { CameraShot, OverlaySet, Pillar } from './types'

export type Stage = 'edit' | 'present' | 'record'
export type ToolTab = 'scene' | 'camera' | 'overlays'

const cameraDefaults = { shot: null as CameraShot | null, speed: 1, angle: 38, zoom: 1, transition: 1.1 }

const sceneDefaults = {
  /** Null follows the scenario. */
  traffic: null as number | null,
  /** Campus time for scene lighting (minutes after midnight). */
  clock: null as number | null,
  sensorsOnline: true,
  /** Cars added or removed by hand, for each area (drives the occupancy control). */
  nudges: {} as Record<string, number>,
  showSensors: false,
  showData: false,
}

type SceneControls = typeof sceneDefaults
type CameraControls = typeof cameraDefaults

interface ShowcaseStore {
  /** Seconds into the scenario. */
  time: number
  /** The whole-second playhead the canonical simulation was last replayed to (guards per-frame replays). */
  replayedFor: number
  /** Manual Director events recorded for the current scenario (deterministic history, replayed by the controller). */
  manualEvents: import('../simulation/events').SimulationEventRequest[]
  /** Monotonic counter for deterministic manual-command identifiers. */
  manualSeq: number
  stage: Stage
  tab: ToolTab | null
  tracksOpen: boolean
  controls: SceneControls
  camera: CameraControls
  overlays: OverlaySet
  /** Null shows the explanation that belongs to the scene. */
  pillar: Pillar | null
  setTime: (time: number) => void
  setReplayedFor: (replayedFor: number) => void
  recordManualEvent: (request: import('../simulation/events').SimulationEventRequest) => void
  clearManualEvents: () => void
  setStage: (stage: Stage) => void
  setTab: (tab: ToolTab | null) => void
  setTracksOpen: (open: boolean) => void
  setControls: (change: Partial<SceneControls>) => void
  nudge: (areaId: string, cars: number) => void
  setCamera: (change: Partial<CameraControls>) => void
  /** Changes some switches, or applies a whole saved set. */
  setOverlays: (change: Partial<OverlaySet>) => void
  setPillar: (pillar: Pillar | null) => void
  /** Drops manual changes, so the scenario plays as written. */
  resetControls: () => void
  /** Clears whatever belonged to the scenario before. Overlay switches and camera pacing are kept. */
  startScenario: () => void
  /** Manual Director command (Part 6B.4a final): the single command boundary. */
  applyScenarioEvent: (request: import('../simulation/events').SimulationEventRequest | Omit<import('../simulation/events').SimulationEventRequest, 'requestId'>) => import('../simulation/events').SimulationEventOutcome
}

/**
 * Preview state of Director Mode. It holds switches and the playhead, never
 * parking figures: those are worked out from the shared data in
 * `useScenarioAreas`. The scenario, playback state and speed live in the shared
 * `useParkSyncStore`, where the simulation engine (Part 6B) will read them.
 */
export const useShowcaseStore = create<ShowcaseStore>()((set, get) => ({
  time: 0,
  replayedFor: -1,
  manualEvents: [],
  manualSeq: 0,
  stage: 'edit',
  tab: null,
  tracksOpen: false,
  controls: sceneDefaults,
  camera: cameraDefaults,
  overlays: defaultOverlays,
  pillar: null,
  setTime: (time) => set({ time }),  setReplayedFor: (replayedFor) => set({ replayedFor }),
  /** Record one manual Director command into the scenario's deterministic history. */
  recordManualEvent: (request) =>
    set((state) => ({
      manualEvents: [...state.manualEvents, request],
      manualSeq: Math.max(state.manualSeq, Number(/(\d+)$/.exec(request.requestId)?.[1] ?? 0)),
    })),
  /** Clear the manual history (scenario reset/switch). */
  clearManualEvents: () => set({ manualEvents: [], manualSeq: 0 }),
  setStage: (stage) => set({ stage }),
  setTab: (tab) => set({ tab }),
  setTracksOpen: (tracksOpen) => set({ tracksOpen }),
  setControls: (change) => set((state) => ({ controls: { ...state.controls, ...change } })),
  nudge: (areaId, cars) => set((state) => ({ controls: { ...state.controls, nudges: { ...state.controls.nudges, [areaId]: (state.controls.nudges[areaId] ?? 0) + cars } } })),
  setCamera: (change) => set((state) => ({ camera: { ...state.camera, ...change } })),
  setOverlays: (change) => set((state) => ({ overlays: { ...state.overlays, ...change } })),
  setPillar: (pillar) => set({ pillar }),
  resetControls: () => set((state) => ({ controls: sceneDefaults, camera: cameraDefaults, overlays: { ...state.overlays, route: true, phone: true } })),
  startScenario: () => set((state) => ({ time: 0, replayedFor: -1, manualEvents: [], manualSeq: 0, controls: sceneDefaults, camera: { ...state.camera, shot: null, zoom: 1 }, pillar: null })),
  /**
   * Manual Director command (Part 6B.4a final): the single command boundary.
   * Applies the request through the canonical reducer at the current scenario
   * clock, and every ACCEPTED command is recorded into the scenario's manual
   * history exactly once (so replay and seeking preserve it). Rejected
   * commands are returned visibly and never recorded. The `requestId` is
   * assigned here as a deterministic sequence number (`man-0001`), so callers
   * cannot collide ids within one second; commands that carry their own id
   * (tests) keep it and advance the sequence.
   */
  applyScenarioEvent: (request) => {
    const sim = useSimulationStore.getState()
    const seq = get().manualSeq + 1
    const id = 'requestId' in request && request.requestId ? request.requestId : `man-${String(seq).padStart(4, '0')}`
    const full = { ...request, requestId: id } as import('../simulation/events').SimulationEventRequest
    const result = require0_reduceEvent()(sim.state, full, sim.sourceAreas)
    if (result.outcome.accepted) {
      set((state) => ({
        manualSeq: seq,
        manualEvents: [...state.manualEvents, full],
      }))
      useSimulationStore.setState({
        state: result.state,
        areas: projectAreas(result.state, sim.sourceAreas),
        clock: projectClock(result.state),
      })
    }
    return result.outcome
  },
}))

// Local import indirection to avoid a module cycle at load time.
let reduceEventLoader: (() => typeof import('../simulation/reducer').reduceEvent) | null = null
export function registerReduceEventLoader(loader: () => typeof import('../simulation/reducer').reduceEvent): void {
  reduceEventLoader = loader
}
function require0_reduceEvent() {
  if (!reduceEventLoader) throw new Error('reduceEvent loader not registered')
  return reduceEventLoader()
}
