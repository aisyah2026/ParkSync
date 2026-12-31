import { useCallback, useEffect, useRef } from 'react'
import { useParkSyncStore } from '../stores/useParkSyncStore'
import { useSimulationStore } from '../simulation/useSimulationStore'
import { replayScenarioTo } from '../simulation/scenarioController'
import { reduceEvent } from '../simulation/reducer'
import { registerReduceEventLoader } from './useShowcaseStore'
registerReduceEventLoader(() => reduceEvent)
import { projectAreas } from '../simulation/selectors'
import { clockFromMillis } from '../simulation/clock'
import { findScenario } from './data/scenarios'
import { sceneIndexAt } from './timeline'
import type { ScenarioId } from './types'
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
    const running = useParkSyncStore.getState().simulationStatus === 'running'
    useShowcaseStore.getState().startScenario()
    useParkSyncStore.getState().setScenario({ id, name: next.name, description: next.summary })
    if (running) useParkSyncStore.getState().setSimulationStatus('running')
  }, [])

  /**
   * Real scenario restart (Part 6C correction B): clears the manual event
   * history and replay state, restoring the scenario's deterministic initial
   * state. Distinct from seeking to zero, which keeps the manual history so
   * the playhead can scrub back through what the Director did.
   */
  const restart = useCallback(() => {
    useShowcaseStore.getState().startScenario()
  }, [])

  return { scenario, scene: scenario.scenes[index]!, index, playing, speed, play, pause, toggle: playing ? pause : play, seek, step, select, restart }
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

/**
 * The parking areas as the current scene shows them — now driven by the
 * canonical simulation engine (Part 6B.4): the deterministic scenario
 * controller replays the scenario's compiled events plus automatic traffic
 * up to the playhead, so Director figures, the phone overlay and the normal
 * interfaces all read the same canonical state. Memoised on the playhead
 * (whole seconds): replay happens per position change, not per frame.
 */
export function useScenarioAreas(_director: Director) {
  const areas = useSimulationStore((state) => state.areas)
  // The replay hook (useDirectorScenario) owns replay and store commits;
  // this hook simply reads the canonical projection, which is already the
  // scenario position.
  return areas
}

  /**
   * Owns the scenario replay (Part 6B.4): whenever the whole-second playhead
   * moves to a position the engine has not yet replayed — or a manual
   * Director command was recorded, which changes the deterministic outcome at
   * the SAME position — the deterministic scenario controller rebuilds the
   * canonical state for that position and commits it to the simulation store.
   * Seeking backward replays from the scenario's deterministic initial state;
   * forward playback processes only newly due events. The ordinary
   * autonomous runtime is paused while the scenario owns the simulation
   * (single scheduler rule).
   */
  export function useDirectorScenario(scenario: ReturnType<typeof findScenario>) {
    // Vehicles that arrive one by one need finer steps than a second.
    const steps = scenario.scenes.some((scene) => scene.over) ? 4 : 1
    const time = useShowcaseStore((state) => Math.floor(state.time * steps) / steps)
    const replayedFor = useShowcaseStore((state) => state.replayedFor)
    const stage = useShowcaseStore((state) => state.stage)
    const manualEvents = useShowcaseStore((state) => state.manualEvents)
    const manualCount = manualEvents.length
    const replayedCountRef = useRef(manualCount)
    useEffect(() => {
      const sim = useSimulationStore.getState()
      // Director owns the simulation while this page is mounted: the ordinary
      // autonomous runtime must not tick in parallel.
      sim.pause()
      // A newly recorded manual event means the position must be replayed
      // even though the playhead did not move: the deterministic history now
      // produces a different state at this position.
      const manualChanged = replayedCountRef.current !== manualCount
      if (manualChanged) replayedCountRef.current = manualCount
      if (replayedFor === time && !manualChanged) return
      const result = replayScenarioTo(scenario, sim.sourceAreas, time, manualEvents)
      useSimulationStore.setState({
        state: result.state,
        areas: projectAreas(result.state, sim.sourceAreas),
        clock: clockFromMillis(result.state.clockMillis),
      })
      useShowcaseStore.getState().setReplayedFor(time)
    }, [time, replayedFor, scenario, stage, manualCount, manualEvents])
}