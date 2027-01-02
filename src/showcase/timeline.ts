import type { Detection, FlowStage, Scenario, Scene, TrackId } from './types'
import { detourTo } from '../campus/data/scene'
import { cameraPresets } from './data/cameraPresets'
import { flowStages } from './data/scenarios'

export const sceneIndexAt = (scenario: Scenario, time: number) => {
  let index = 0
  scenario.scenes.forEach((scene, i) => { if (time >= scene.at) index = i })
  return index
}

export const sceneEnd = (scenario: Scenario, index: number) => scenario.scenes[index + 1]?.at ?? scenario.seconds

/** When the scene's event is reported: once its changes have happened. */
export const eventTime = (scene: Scene) => scene.at + (scene.over ?? 0)

/** Share of the scene that has played, 0 to 1. */
export const sceneShare = (scenario: Scenario, index: number, time: number) => {
  const start = scenario.scenes[index]!.at
  return Math.min(1, Math.max(0, (time - start) / (sceneEnd(scenario, index) - start)))
}

/** The detection whose effects show at a moment. */
export const detectionAt = (scenario: Scenario, time: number): Detection | null => scenario.detections?.find((d) => time >= d.at && time < d.until) ?? null

/** Step of the information flow. The 3D scenario works it out from its detections. */
export function flowAt(scenario: Scenario, scene: Scene, time: number): FlowStage | undefined {
  if (scene.flow !== undefined) return scene.flow
  const d = scenario.detections?.find((item) => item.by === 'other' && time >= item.at - 3 && time < item.until)
  if (!d) return undefined
  return time < d.at ? 0 : time < d.sent ? 1 : time < d.cloud ? 2 : time < d.counted ? 3 : time < d.counted + 1.2 ? 4 : 5
}

/** Share of its route that a scene has covered at a moment. */
export function routeShareAt(scenario: Scenario, index: number, time: number): number {
  const { from = 0, to = 1 } = scenario.scenes[index]!.route ?? {}
  return from + (to - from) * sceneShare(scenario, index, time)
}

/** Metres left of a trip, in steps of ten. The phone and the overlay both use it, so they always agree. */
export const metresLeft = (total: number, share: number) => Math.max(0, Math.round((total * (1 - share)) / 10) * 10)

/** Key of a scene's route in the campus data. */
export const routeKey = (route: NonNullable<Scene['route']>) => (route.detour ? detourTo(route.areaId) : route.areaId)

export interface Clip { from: number; to: number; label: string; tone?: 'royal' | 'rose' | 'violet' | 'sky' }
export interface Mark { at: number; label: string }
export interface Track { id: TrackId; label: string; clips: Clip[]; marks: Mark[] }

const phoneNames: Record<NonNullable<Scene['phone']>, string> = {
  search: 'Search', map: 'Map', update: 'Update', recommendation: 'Suggestion', bay: 'Bay', navigate: 'Directions', full: 'Full notice', unverified: 'Not verified', parked: 'Parked', walk: 'Walk', arrived: 'Arrived',
}

/** Works out all eight tracks from the scenes, so a scenario is written once. */
export function buildTracks(scenario: Scenario): Track[] {
  const { scenes } = scenario
  const clips = (label: (scene: Scene) => string | undefined, tone: Clip['tone']): Clip[] => {
    const list: Clip[] = []
    scenes.forEach((scene, i) => {
      const name = label(scene)
      const last = list[list.length - 1]
      if (!name) return
      if (last && last.label === name && last.to === scene.at) last.to = sceneEnd(scenario, i)
      else list.push({ from: scene.at, to: sceneEnd(scenario, i), label: name, tone })
    })
    return list
  }
  const marks = (kind: NonNullable<Scene['event']>['kind']): Mark[] =>
    scenes.flatMap((scene) => (scene.event?.kind === kind ? [{ at: eventTime(scene), label: scene.event.text }] : []))
  return [
    { id: 'camera', label: 'Camera', clips: clips((scene) => cameraPresets.find((item) => item.id === scene.shot.preset)?.label, 'royal'), marks: [] },
    { id: 'vehicles', label: 'Vehicles', clips: clips((scene) => (scenario.id === 'compare' ? 'Two trips' : scene.route ? (scene.route.kind === 'driving' ? 'Driver’s trip' : 'On foot') : scene.detection ? undefined : 'Campus traffic'), 'sky'), marks: [] },
    { id: 'parking', label: 'Parking events', clips: [], marks: [...marks('parking'), ...marks('driver')].sort((a, b) => a.at - b.at) },
    { id: 'sensors', label: 'Sensor events', clips: [...clips((scene) => (scene.detection === 'offline' ? 'No signal' : scene.detection ? 'Bay sensor' : undefined), 'violet'), ...(scenario.detections ?? []).map((d): Clip => ({ from: d.at, to: d.sent, label: 'Detection', tone: 'violet' }))], marks: marks('sensor') },
    { id: 'data', label: 'Data transfer', clips: [...clips((scene) => (scene.flow === undefined ? undefined : flowStages[scene.flow].short), 'sky'), ...(scenario.detections ?? []).map((d): Clip => ({ from: d.sent, to: d.counted, label: 'To the cloud', tone: 'sky' }))], marks: scenario.id === 'iot' ? [] : marks('data') },
    { id: 'app', label: 'App overlay', clips: clips((scene) => scene.phone && phoneNames[scene.phone], 'rose'), marks: [] },
    { id: 'transitions', label: 'Transitions', clips: [], marks: scenes.slice(1).flatMap((scene, i) => (JSON.stringify(scene.shot) === JSON.stringify(scenes[i]!.shot) ? [] : [{ at: scene.at, label: 'Dissolve' }])) },
    { id: 'text', label: 'Text', clips: clips((scene) => scene.title, 'royal'), marks: [] },
  ]
}

export const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
