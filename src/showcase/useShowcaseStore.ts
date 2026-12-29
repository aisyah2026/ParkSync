import { create } from 'zustand'
import type { CameraShot, OverlayId, Pillar } from './types'

export type Stage = 'edit' | 'present' | 'record'
export type ToolTab = 'scene' | 'camera' | 'overlays'

export const defaultOverlays: Record<OverlayId, boolean> = { brand: true, title: true, availability: true, sensors: true, route: true, industry: false, disclosure: true }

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
  showRoutes: true,
  showSensors: false,
  showData: false,
  showApp: true,
}

export type SceneControls = typeof sceneDefaults
export type CameraControls = typeof cameraDefaults

interface ShowcaseStore {
  /** Seconds into the scenario. */
  time: number
  stage: Stage
  tab: ToolTab | null
  tracksOpen: boolean
  controls: SceneControls
  camera: CameraControls
  overlays: Record<OverlayId, boolean>
  /** Null shows the explanation that belongs to the scene. */
  pillar: Pillar | null
  setTime: (time: number) => void
  setStage: (stage: Stage) => void
  setTab: (tab: ToolTab | null) => void
  setTracksOpen: (open: boolean) => void
  setControls: (change: Partial<SceneControls>) => void
  nudge: (areaId: string, cars: number) => void
  setCamera: (change: Partial<CameraControls>) => void
  setOverlay: (id: OverlayId, on: boolean) => void
  setPillar: (pillar: Pillar | null) => void
  /** Drops manual changes, so the scenario plays as written. */
  resetControls: () => void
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
  setOverlay: (id, on) => set((state) => ({ overlays: { ...state.overlays, [id]: on } })),
  setPillar: (pillar) => set({ pillar }),
  resetControls: () => set({ controls: sceneDefaults, camera: cameraDefaults }),
}))
