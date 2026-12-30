import { create } from 'zustand'
import { defaultOverlays } from './data/overlayOptions'
import type { CameraShot, OverlaySet, Pillar } from './types'

export type Stage = 'edit' | 'present' | 'record'
export type ToolTab = 'scene' | 'camera' | 'overlays'

const cameraDefaults = { shot: null as CameraShot | null, speed: 1, angle: 38, zoom: 1, transition: 1.1 }

const sceneDefaults = {
  /** Null follows the scenario. */
  traffic: null as number | null,
  /** Added to every verified area, as a share of its spaces. */
  demand: 0,
  clock: null as number | null,
  sensorsOnline: true,
  /** Cars added or removed by hand, for each area. */
  nudges: {} as Record<string, number>,
  showSensors: false,
  showData: false,
}

type SceneControls = typeof sceneDefaults
type CameraControls = typeof cameraDefaults

interface ShowcaseStore {
  /** Seconds into the scenario. */
  time: number
  stage: Stage
  tab: ToolTab | null
  tracksOpen: boolean
  controls: SceneControls
  camera: CameraControls
  overlays: OverlaySet
  /** Null shows the explanation that belongs to the scene. */
  pillar: Pillar | null
  setTime: (time: number) => void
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
}

/**
 * Preview state of Director Mode. It holds switches and the playhead, never
 * parking figures: those are worked out from the shared data in
 * `useScenarioAreas`. The scenario, playback state and speed live in the shared
 * `useParkSyncStore`, where the simulation engine (Part 6B) will read them.
 */
export const useShowcaseStore = create<ShowcaseStore>()((set) => ({
  time: 0,
  stage: 'edit',
  tab: null,
  tracksOpen: false,
  controls: sceneDefaults,
  camera: cameraDefaults,
  overlays: defaultOverlays,
  pillar: null,
  setTime: (time) => set({ time }),
  setStage: (stage) => set({ stage }),
  setTab: (tab) => set({ tab }),
  setTracksOpen: (tracksOpen) => set({ tracksOpen }),
  setControls: (change) => set((state) => ({ controls: { ...state.controls, ...change } })),
  nudge: (areaId, cars) => set((state) => ({ controls: { ...state.controls, nudges: { ...state.controls.nudges, [areaId]: (state.controls.nudges[areaId] ?? 0) + cars } } })),
  setCamera: (change) => set((state) => ({ camera: { ...state.camera, ...change } })),
  setOverlays: (change) => set((state) => ({ overlays: { ...state.overlays, ...change } })),
  setPillar: (pillar) => set({ pillar }),
  resetControls: () => set((state) => ({ controls: sceneDefaults, camera: cameraDefaults, overlays: { ...state.overlays, route: true, phone: true } })),
  startScenario: () => set((state) => ({ time: 0, controls: sceneDefaults, camera: { ...state.camera, shot: null, zoom: 1 }, pillar: null })),
}))
