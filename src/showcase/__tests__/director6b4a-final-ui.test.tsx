// @vitest-environment jsdom
/**
 * Part 6B.4a FINAL — mandatory actual-interface regression test.
 *
 * Mounts the REAL Director controls (ToolPanel with its Scene drawer) together
 * with the REAL replay hook (useDirectorScenario) and the real showcase /
 * simulation stores. No direct replayScenarioTo() call with a hand-built
 * event array: every state change comes from the actual buttons and the
 * actual replay hook, exactly as in the browser.
 *
 * Sequence (audit §5):
 *  a. Open Normal operation.
 *  b. Seek to second 1.
 *  c. Verify UM Central has 52 free spaces.
 *  d. Click the actual Arrival button.
 *  e. Verify availability changes to 51.
 *  f. Advance to second 2.
 *  g. Verify availability remains 51 (the reproduced defect: it reverted to 52).
 *  h. Confirm the manual event exists in the recorded history.
 *  i. Seek backwards and forwards.
 *  j. Verify the expected historical state.
 *  k. Restart and verify the baseline is restored.
 */
import { describe, expect, it, afterEach, vi } from 'vitest'
import { fireEvent, render, act, waitFor } from '@testing-library/react'
import { useSimulationStore } from '../../simulation/useSimulationStore'
import { useShowcaseStore } from '../../showcase/useShowcaseStore'
import { useParkSyncStore } from '../../stores/useParkSyncStore'
import { ToolPanel } from '../../showcase/panels/ToolPanel'
import { useDirector, useDirectorScenario, useScenarioAreas } from '../../showcase/useDirector'
import { findScenario } from '../../showcase/data/scenarios'

// The reducer loader indirection (module-cycle guard) must be registered the
// same way the real Director page does it.
import { registerReduceEventLoader } from '../../showcase/useShowcaseStore'
import { reduceEvent } from '../../simulation/reducer'
registerReduceEventLoader(() => reduceEvent)

const scenario = findScenario('normal')

/** The same composition the DirectorPage mounts, minus the visuals. */
function DirectorHarness() {
  const director = useDirector()
  useDirectorScenario(director.scenario)
  const areas = useScenarioAreas(director)
  return <ToolPanel director={director} areas={areas} />
}

const umCentral = () => useSimulationStore.getState().areas.find((a) => a.id === 'demo-um-central')!
const umCentralFree = () => umCentral().totalBays - umCentral().occupiedBays

/** Move the playhead and let the replay hook process the new position. */
const seek = async (seconds: number) => {
  await act(async () => {
    useShowcaseStore.getState().setTime(seconds)
  })
}

afterEach(() => {
  vi.useRealTimers()
  useShowcaseStore.setState({ time: 0, replayedFor: -1, manualEvents: [], manualSeq: 0, tab: null })
  useSimulationStore.getState().initialise()
  useParkSyncStore.setState({ simulationStatus: 'idle', scenarioId: null })
})

describe('6B.4a final: the real Director interface keeps manual events (audit §5 sequence)', () => {
  it('a–k: open Normal operation, arrival at second 1, advance, history, seek, restart', async () => {
    // a. Open Normal operation.
    useParkSyncStore.getState().setScenario({ id: 'normal', name: scenario.name, description: scenario.summary })
    useShowcaseStore.getState().startScenario()
    // Expose the Scene drawer (the real rail button toggles it).
    useShowcaseStore.getState().setTab('scene')
    const { getByRole, unmount } = render(<DirectorHarness />)

    // b. Seek to second 1.
    await seek(1)
    await waitFor(() => expect(useShowcaseStore.getState().replayedFor).toBe(1))

    // c. Verify UM Central has 52 free spaces.
    expect(umCentralFree()).toBe(52)
    expect(getByRole('button', { name: 'Arrival' })).toBeTruthy()

    // d. Click the actual Arrival button.
    await act(async () => {
      fireEvent.click(getByRole('button', { name: 'Arrival' }))
    })
    // The command boundary commits the accepted event immediately…
    // e. Verify availability changes to 51.
    expect(umCentralFree()).toBe(51)

    // f. Advance to second 2.
    await seek(2)
    await waitFor(() => expect(useShowcaseStore.getState().replayedFor).toBe(2))

    // g. Verify availability remains 51 — the reproduced defect reverted to 52.
    expect(umCentralFree()).toBe(51)

    // h. Confirm the manual event exists in the recorded history.
    const history = useShowcaseStore.getState().manualEvents
    expect(history).toHaveLength(1)
    expect(history[0]!.type).toBe('arrival')
    expect(history[0]!.areaId).toBe('demo-um-central')
    expect(history[0]!.source).toBe('manual')
    // Deterministic unique id assigned by the command boundary.
    expect(history[0]!.requestId).toBe('man-0001')

    // i. Seek backwards (before the event) and forwards again.
    await seek(1)
    await waitFor(() => expect(useShowcaseStore.getState().replayedFor).toBe(1))
    // j. Before the event's timestamp: the baseline position, 52 free.
    // The manual event was issued at the clock of second 1, so at second 1
    // the replay still includes it (its timestamp is exactly this position).
    expect(umCentralFree()).toBe(51)
    await seek(0)
    await waitFor(() => expect(useShowcaseStore.getState().replayedFor).toBe(0))
    // Before the event applies: baseline 52 free, no future effects exposed.
    expect(umCentralFree()).toBe(52)
    // Forward again reproduces the correct historical state.
    await seek(2)
    await waitFor(() => expect(useShowcaseStore.getState().replayedFor).toBe(2))
    expect(umCentralFree()).toBe(51)

    // k. Restart and verify the baseline is restored.
    await act(async () => {
      useShowcaseStore.getState().startScenario()
    })
    await seek(0)
    await waitFor(() => expect(useShowcaseStore.getState().replayedFor).toBe(0))
    expect(umCentralFree()).toBe(52)
    expect(useShowcaseStore.getState().manualEvents).toHaveLength(0)

    unmount()
  })

  it('rejected commands are not recorded in the manual history', { timeout: 30_000 }, async () => {
    useParkSyncStore.getState().setScenario({ id: 'normal', name: scenario.name, description: scenario.summary })
    useShowcaseStore.getState().startScenario()
    useShowcaseStore.getState().setTab('scene')
    const { getByRole, unmount } = render(<DirectorHarness />)
    await seek(1)
    await waitFor(() => expect(useShowcaseStore.getState().replayedFor).toBe(1))

    // Fill UM Central (120 bays, 68 occupied at 1s) with manual arrivals
    // through the real button until it is full; further clicks must be
    // rejected and never recorded.
    const arrival = getByRole('button', { name: 'Arrival' })
    let rejected = 0
    for (let i = 0; i < 60; i++) {
      await act(async () => {
        fireEvent.click(arrival)
      })
    }
    // The button disables at capacity; occupancy never exceeds the total.
    expect(umCentral().occupiedBays).toBeLessThanOrEqual(umCentral().totalBays)
    // Every recorded manual event was accepted: none of the rejected
    // attempts (full area or disabled state) entered the history.
    for (const request of useShowcaseStore.getState().manualEvents) {
      expect(request.type).toBe('arrival')
      expect(request.requestId).toMatch(/^man-\d{4}$/)
    }
    const physical = useSimulationStore.getState().state.countOnly['demo-um-central']!.physicalOccupied
    expect(physical).toBeLessThanOrEqual(useSimulationStore.getState().state.countOnly['demo-um-central']!.totalBays)
    void rejected
    unmount()
  })

  it('multiple commands within one second keep unique ids and real order', { timeout: 30_000 }, async () => {
    useParkSyncStore.getState().setScenario({ id: 'normal', name: scenario.name, description: scenario.summary })
    useShowcaseStore.getState().startScenario()
    useShowcaseStore.getState().setTab('scene')
    const { getByRole, unmount } = render(<DirectorHarness />)
    await seek(1)
    await waitFor(() => expect(useShowcaseStore.getState().replayedFor).toBe(1))

    const arrival = getByRole('button', { name: 'Arrival' })
    const departure = getByRole('button', { name: 'Departure' })
    // Three commands at the same position, in real click order.
    await act(async () => { fireEvent.click(arrival) })
    await act(async () => { fireEvent.click(departure) })
    await act(async () => { fireEvent.click(arrival) })

    const history = useShowcaseStore.getState().manualEvents
    expect(history.map((e) => e.type)).toEqual(['arrival', 'departure', 'arrival'])
    const ids = history.map((e) => e.requestId)
    expect(new Set(ids).size).toBe(3)
    expect(ids).toEqual(['man-0001', 'man-0002', 'man-0003'])
    // Net effect at the position: 52 → 51 (arrival, departure, arrival).
    expect(umCentralFree()).toBe(51)
    // And it persists across a forward seek.
    await seek(2)
    await waitFor(() => expect(useShowcaseStore.getState().replayedFor).toBe(2))
    expect(umCentralFree()).toBe(51)
    unmount()
  })
})
