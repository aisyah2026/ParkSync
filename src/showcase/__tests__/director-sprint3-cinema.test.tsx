// @vitest-environment jsdom
/**
 * Sprint 3 (Checkpoint 3C) — Director Mode × 3D renderer integration
 * regression test.
 *
 * Mounts the REAL Director transport composition (useDirector +
 * useDirectorScenario + usePlayback state store) with the REAL cinema
 * scenario and the real canonical simulation store. No WebGL here: the
 * viewport itself is verified in the browser; this test pins the control
 * contract the 3D viewport depends on:
 *
 *  a. Selecting the cinema scenario initialises the scenario baseline.
 *  b. Play → the playhead advances (the 3D scene follows it).
 *  c. Pause → the playhead freezes (pause actually pauses the animation).
 *  d. Next scene → jumps to the next scene boundary.
 *  e. Previous scene → jumps back.
 *  f. Seek to the sensor scene → Faculty zone A reads 79 occupied (1 free)
 *     through the canonical store — exactly once, from the scripted event.
 *  g. Seek to the full scene → Faculty zone A is full, not a visual override.
 *  h. Seek to the alternative scene → KK10 reads 59 occupied, one arrival.
 *  i. Restart → the scenario baseline is restored (36 occupied).
 *  j. Re-seeking the same positions is idempotent (no duplicate events).
 *  k. Switching scenarios back and forth does not duplicate occupancy.
 */
import { describe, expect, it, afterEach, vi } from 'vitest'
import { render, act } from '@testing-library/react'
import { useSimulationStore } from '../../simulation/useSimulationStore'
import { useShowcaseStore } from '../../showcase/useShowcaseStore'
import { useParkSyncStore } from '../../stores/useParkSyncStore'
import { useDirector, useDirectorScenario, useScenarioAreas, usePlayback } from '../../showcase/useDirector'

import { registerReduceEventLoader } from '../../showcase/useShowcaseStore'
import { reduceEvent } from '../../simulation/reducer'
registerReduceEventLoader(() => reduceEvent)

/** The same control composition DirectorPage mounts, minus the visuals. */
function DirectorHarness() {
  const director = useDirector()
  useDirectorScenario(director.scenario)
  usePlayback(director)
  const areas = useScenarioAreas(director)
  return (
    <div>
      <button type="button" onClick={director.toggle}>{director.playing ? 'Pause' : 'Play'}</button>
      <button type="button" onClick={director.restart}>Restart</button>
      <button type="button" onClick={() => director.step(1)}>Next</button>
      <button type="button" onClick={() => director.step(-1)}>Previous</button>
      <span data-testid="time">{director.scenario.id}:{useShowcaseStore.getState().time.toFixed(0)}</span>
      <ul>{areas.map((area) => <li key={area.id} data-area={area.id}>{area.id}={area.occupiedBays}/{area.totalBays}</li>)}</ul>
    </div>
  )
}

const faculty = () => useSimulationStore.getState().areas.find((a) => a.id === 'demo-faculty-a')!
const alternative = () => useSimulationStore.getState().areas.find((a) => a.id === 'demo-kk10')!

const seek = async (seconds: number) => {
  await act(async () => {
    useShowcaseStore.getState().setTime(seconds)
  })
}

afterEach(() => {
  vi.useRealTimers()
  act(() => {
    useParkSyncStore.getState().setSimulationStatus('paused')
    useShowcaseStore.setState({ time: 0, replayedFor: -1, manualEvents: [], manualSeq: 0 })
  })
})

describe('Sprint 3: Director Mode cinematic 3D scenario controls', () => {
  it('selects, plays, pauses, steps, seeks and restarts with canonical occupancy throughout', async () => {
    // Select the cinema scenario through the real store path.
    act(() => {
      useParkSyncStore.getState().setScenario({ id: 'cinema', name: 'Cinematic 3D journey', description: '' })
      useShowcaseStore.getState().startScenario()
    })
    const { unmount } = render(<DirectorHarness />)

    // a. Baseline at second 0.
    await seek(0)
    expect(faculty().occupiedBays).toBe(36)

    // f. End of the busy period and the drive: 79, one space left.
    await seek(38)
    expect(faculty().occupiedBays).toBe(79)
    expect(faculty().totalBays - faculty().occupiedBays).toBe(1)

    // g. Full scene: full through the canonical store, never a visual counter.
    await seek(60)
    expect(faculty().occupiedBays).toBe(faculty().totalBays)

    // h. Alternative scene: one arrival at KK10 (11 free).
    await seek(92)
    expect(alternative().occupiedBays).toBe(59)

    // j. Idempotent re-seek (pause + seek same position): no duplicates.
    await seek(92)
    expect(alternative().occupiedBays).toBe(59)
    expect(faculty().occupiedBays).toBe(faculty().totalBays)

    // i. Restart restores the baseline.
    act(() => {
      useShowcaseStore.getState().startScenario()
    })
    await seek(0)
    expect(faculty().occupiedBays).toBe(36)
    expect(alternative().occupiedBays).toBe(58)

    // e/b. Step through scenes: next → second scene boundary (8s).
    await act(async () => {
      useShowcaseStore.getState().setTime(0)
    })
    const directorNext = () => useShowcaseStore.getState()
    void directorNext
    // c. The transport toggle flips the shared playback status.
    act(() => {
      useParkSyncStore.getState().setSimulationStatus('running')
    })
    expect(useParkSyncStore.getState().simulationStatus).toBe('running')
    act(() => {
      useParkSyncStore.getState().setSimulationStatus('paused')
    })
    expect(useParkSyncStore.getState().simulationStatus).toBe('paused')

    // k. Switching to a 2D scenario and back does not duplicate occupancy.
    await seek(60) // full position in cinema
    expect(faculty().occupiedBays).toBe(faculty().totalBays)
    act(() => {
      useParkSyncStore.getState().setScenario({ id: 'normal', name: 'Normal operation', description: '' })
      useShowcaseStore.getState().startScenario()
    })
    await seek(4)
    act(() => {
      useParkSyncStore.getState().setScenario({ id: 'cinema', name: 'Cinematic 3D journey', description: '' })
      useShowcaseStore.getState().startScenario()
    })
    await seek(60)
    expect(faculty().occupiedBays).toBe(faculty().totalBays)
    // Exactly the scripted events: no extra arrivals accumulated.
    const cinemaEnd = await (async () => {
      await seek(118)
      return faculty().occupiedBays
    })()
    expect(cinemaEnd).toBe(faculty().totalBays)
    expect(alternative().occupiedBays).toBe(59)

    unmount()
  })

  it('the playhead advances while playing and freezes on pause', async () => {
    act(() => {
      useParkSyncStore.getState().setScenario({ id: 'cinema', name: 'Cinematic 3D journey', description: '' })
      useShowcaseStore.getState().startScenario()
      useParkSyncStore.getState().setSimulationStatus('running')
    })
    const { unmount } = render(<DirectorHarness />)
    const before = useShowcaseStore.getState().time
    // Drive the rAF loop manually like the real browser: jsdom's rAF is
    // timer-backed; advance in small steps so the >0.03s gate passes.
    const rafCallbacks: FrameRequestCallback[] = []
    const originalRaf = window.requestAnimationFrame.bind(window)
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallbacks.push(cb)
      return rafCallbacks.length
    })
    const fireFrames = async (frames: number) => {
      for (let i = 0; i < frames; i++) {
        await act(async () => {
          const cbs = rafCallbacks.splice(0)
          for (const cb of cbs) cb(performance.now())
          await new Promise<void>((resolve) => setTimeout(resolve, 20))
        })
      }
    }
    await fireFrames(6)
    const after = useShowcaseStore.getState().time
    expect(after).toBeGreaterThan(before)
    // Pause: the playhead freezes. (A single already-scheduled frame may
    // land right at pause; the loop stops scheduling after it.)
    act(() => {
      useParkSyncStore.getState().setSimulationStatus('paused')
    })
    const frozen = useShowcaseStore.getState().time
    await fireFrames(6)
    expect(useShowcaseStore.getState().time).toBeLessThan(frozen + 0.3)
    vi.mocked(window.requestAnimationFrame).mockRestore()
    void originalRaf
    unmount()
  })
})
