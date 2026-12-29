import { useCallback, useEffect, useMemo } from 'react'
import { withOccupied, withPreview } from '../data/demo/areas'
import { useParkingAreas } from '../hooks/useParkingData'
import { useParkSyncStore } from '../stores/useParkSyncStore'
import type { ParkingArea } from '../types/parkingView'
import { availabilityLevel } from '../utils/availability'
import { findScenario, scenarios } from './data/scenarios'
import { sceneIndexAt } from './timeline'
import type { AreaChange, ScenarioId } from './types'
import { useShowcaseStore } from './useShowcaseStore'

/** Scenario, playhead and transport. Playback state is kept in the shared store. */
export function useDirector() {
  const scenario = findScenario(useParkSyncStore((state) => state.scenarioId))
  const playing = useParkSyncStore((state) => state.simulationStatus) === 'running'
  const speed = useParkSyncStore((state) => state.simulationSpeed)
  const index = useShowcaseStore((state) => sceneIndexAt(scenario, state.time))

  const play = useCallback(() => {
    const { time, setTime } = useShowcaseStore.getState()
    if (time >= scenario.seconds) setTime(0)
    useParkSyncStore.getState().setSimulationStatus('running')
  }, [scenario])
  const pause = useCallback(() => useParkSyncStore.getState().setSimulationStatus('paused'), [])
  const seek = useCallback((time: number) => useShowcaseStore.getState().setTime(Math.min(scenario.seconds, Math.max(0, time))), [scenario])
  const step = useCallback(
    (way: 1 | -1) => {
      const { time } = useShowcaseStore.getState()
      const now = sceneIndexAt(scenario, time)
      const target = scenario.scenes[now + way]
      if (way < 0 && time - scenario.scenes[now]!.at > 1.5) seek(scenario.scenes[now]!.at)
      else if (target) seek(target.at)
    },
    [scenario, seek],
  )
  const select = useCallback((id: ScenarioId) => {
    const next = findScenario(id)
    const { setTime, setCamera, setControls } = useShowcaseStore.getState()
    const running = useParkSyncStore.getState().simulationStatus === 'running'
    setTime(0)
    setCamera({ shot: null })
    setControls({ nudges: {}, demand: 0, sensorsOnline: true, traffic: null, clock: null })
    useParkSyncStore.getState().setScenario({ id, name: next.name, description: next.summary })
    if (running) useParkSyncStore.getState().setSimulationStatus('running')
  }, [])

  return { scenario, scene: scenario.scenes[index]!, index, playing, speed, play, pause, toggle: playing ? pause : play, seek, step, select, restart: () => seek(0) }
}

export type Director = ReturnType<typeof useDirector>

/** Moves the playhead. Mount it once. */
export function usePlayback({ scenario, playing, speed, pause }: Director) {
  useEffect(() => {
    if (!playing) return
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const passed = (now - last) / 1000
      // About 30 updates a second is smooth enough for the playhead.
      if (passed > 0.03) {
        last = now
        const { time, setTime } = useShowcaseStore.getState()
        const next = time + Math.min(0.25, passed) * speed
        setTime(Math.min(scenario.seconds, next))
        if (next >= scenario.seconds) return pause()
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, speed, scenario, pause])

  // Leaving the page stops playback, so the shared store is not left running.
  useEffect(() => () => {
    useParkSyncStore.getState().setSimulationStatus(useParkSyncStore.getState().scenarioId ? 'paused' : 'idle')
    useShowcaseStore.getState().setStage('edit')
  }, [])
}

function apply(area: ParkingArea, change: AreaChange | undefined): ParkingArea {
  if (!change) return area
  if (change === 'full' || change === 'unverified') return withPreview(area, change)
  return withOccupied(area, 'occupied' in change ? change.occupied : area.totalBays * Math.min(0.97, Math.max(area.occupiedBays / area.totalBays, change.share)))
}

/**
 * The parking areas as the current scene shows them: the shared figures, with
 * the staged changes and any manual controls on top. Nothing is stored and
 * nothing runs by itself, so this is not a second simulation.
 */
export function useScenarioAreas({ scenario, index }: Director) {
  const shared = useParkingAreas()
  const { demand, nudges, sensorsOnline } = useShowcaseStore((state) => state.controls)
  return useMemo(() => {
    const changes: Record<string, AreaChange> = Object.assign({}, ...scenario.scenes.slice(0, index + 1).map((scene) => scene.changes ?? {}))
    return shared.map((area) => {
      const staged = apply(area, changes[area.id])
      if (availabilityLevel(staged) === 'unverified') return staged
      if (!sensorsOnline && area.id === scenario.areaId) return withPreview(staged, 'unverified')
      const extra = (nudges[area.id] ?? 0) + demand * area.totalBays
      return extra ? withOccupied(staged, staged.occupiedBays + extra) : staged
    })
  }, [shared, scenario, index, demand, nudges, sensorsOnline])
}

export { scenarios }
