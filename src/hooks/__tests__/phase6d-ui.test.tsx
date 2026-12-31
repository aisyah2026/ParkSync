// @vitest-environment jsdom
/**
 * Phase 6D mounted integration tests: the recommendation UI, the prediction
 * UI and the corrected parking-confirmation lifecycle, driven through real
 * React mounts against the canonical simulation store.
 */
import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import { render, act, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { useSimulationStore } from '../../simulation/useSimulationStore'
import { useParkSyncStore } from '../../stores/useParkSyncStore'
import { useNotificationStore } from '../../stores/useNotificationStore'
import { useParkingArrivalStore } from '../../stores/useParkingArrivalStore'
import { useDesignPreviewStore } from '../../stores/useDesignPreviewStore'
import { useRecommendations } from '../useParkingData'
import Predictions from '../../app/pages/parking/Predictions'
import type { ParkingOption } from '../../types/parkingView'
import { nearbyAreas } from '../../data/demo/nearby'

const clock = () => useSimulationStore.getState().clock.millis
const area = (id: string) => useSimulationStore.getState().areas.find((a) => a.id === id)!
const simApply = (type: 'arrival' | 'departure' | 'sensor-offline' | 'sensor-recovered' | 'sensor-reading', areaId: string, bayId?: string) =>
  useSimulationStore.getState().applyEvent({ requestId: `t-${Math.random().toString(36).slice(2)}`, type, timestamp: clock(), areaId, bayId, source: 'manual' })

beforeEach(() => {
  useSimulationStore.getState().initialise()
  useParkSyncStore.setState({ destinationId: null, parkingZoneId: null, parkingBayId: null, userRole: 'student', vehicleType: 'car' })
  useNotificationStore.getState().reset()
  useParkingArrivalStore.getState().reset()
  useDesignPreviewStore.getState().reset()
})

afterEach(() => {
  cleanup()
  useSimulationStore.getState().initialise()
})

/** Hook harness exposing the ranked recommendation for a destination. */
function RecHarness({ destinationId }: { destinationId: string }) {
  const result = useRecommendations(destinationId)
  return (
    <ul data-testid="ranked">
      {result.ranked.map((r) => (
        <li key={r.option.area.id} data-id={r.option.area.id} data-score={r.score} data-explanation={r.explanation} data-free={r.eligibleFree} />
      ))}
      {result.best === null && <li data-testid="none">No eligible facility right now</li>}
    </ul>
  )
}

const rankedIds = () =>
  Array.from(document.querySelectorAll('[data-testid="ranked"] li[data-id]')).map((li) => (li as HTMLElement).dataset.id)

describe('mounted recommendation UI (§12 integration)', () => {
  it('updates the ranking when the recommended facility fills (adaptive, §5)', () => {
    const { unmount } = render(<RecHarness destinationId="fsktm" />)
    const before = rankedIds()
    expect(before.length).toBeGreaterThan(0)
    const first = before[0]!
    // Fill the currently best facility bay by bay.
    act(() => {
      for (let i = 0; i < 120; i++) {
        if (area(first).occupiedBays >= area(first).totalBays) break
        const bay = Object.values(useSimulationStore.getState().state.bays).find((b) => b.areaId === first && b.selectable && !b.hasVehicle)
        if (!bay) break
        simApply('arrival', first, bay.id)
      }
    })
    const after = rankedIds()
    expect(after[0]).not.toBe(first)
    unmount()
  })

  it('excludes a facility from the ranking when its sensor fails, restores after a reading', () => {
    useParkSyncStore.setState({ vehicleType: 'motorcycle' })
    const { unmount } = render(<RecHarness destinationId="fsktm" />)
    expect(rankedIds()).toContain('demo-moto-fsktm')
    act(() => { simApply('sensor-offline', 'demo-moto-fsktm') })
    expect(rankedIds()).not.toContain('demo-moto-fsktm')
    act(() => { simApply('sensor-recovered', 'demo-moto-fsktm') })
    // Recovery alone claims nothing: still excluded until a valid reading.
    expect(rankedIds()).not.toContain('demo-moto-fsktm')
    act(() => { simApply('sensor-reading', 'demo-moto-fsktm') })
    expect(rankedIds()).toContain('demo-moto-fsktm')
    unmount()
  })

  it('changes the ranking with role and vehicle (§5)', () => {
    const { unmount } = render(<RecHarness destinationId="fsktm" />)
    const asStudent = rankedIds()
    act(() => { useParkSyncStore.setState({ vehicleType: 'motorcycle' }) })
    const asMotorcycle = rankedIds()
    expect(asMotorcycle).not.toEqual(asStudent)
    expect(asMotorcycle).toContain('demo-moto-fsktm')
    act(() => { useParkSyncStore.setState({ userRole: 'visitor', vehicleType: 'car' }) })
    const asVisitor = rankedIds()
    expect(asVisitor).not.toEqual(asMotorcycle)
    unmount()
  })

  it('shows an honest empty state when nothing is eligible', () => {
    const { unmount } = render(<RecHarness destinationId="kk10" />)
    act(() => {
      for (const id of nearbyAreas['kk10'] ?? []) {
        if (id !== 'demo-lakeside' && area(id).status !== 'unverified') simApply('sensor-offline', id)
      }
    })
    expect(document.querySelector('[data-testid="none"]')).toBeTruthy()
    unmount()
  })
})

describe('mounted prediction UI (§8, §9)', () => {
  const option: ParkingOption = {
    area: useSimulationStore.getState().areas.find((a) => a.id === 'demo-faculty-a')!,
    walkMetres: 200, walkMinutes: 3, driveMinutes: 6, recommended: true,
  }

  it('renders the live arrival forecast with an estimate label and uncertainty', () => {
    const { unmount } = render(<MemoryRouter><Predictions option={option} /></MemoryRouter>)
    // The arrival summary states an estimate and is not a guarantee.
    const summary = document.body.textContent ?? ''
    expect(summary).toMatch(/spaces free/)
    expect(summary).toMatch(/not statistically validated confidence intervals/)
    expect(summary).toMatch(/not a guarantee/i)
    expect(summary).toMatch(/likely/)
    unmount()
  })

  it('withholds the actionable forecast when the facility is unverified', () => {
    act(() => { simApply('sensor-offline', 'demo-faculty-a') })
    const projected = useSimulationStore.getState().areas.find((a) => a.id === 'demo-faculty-a')!
    expect(projected.status).toBe('unverified')
    const { getByText, unmount } = render(<MemoryRouter><Predictions option={{ ...option, area: projected }} /></MemoryRouter>)
    expect(getByText(/No prediction/)).toBeTruthy()
    unmount()
  })
})

describe('parking confirmation rejection and journey reset (§2A, §2B)', () => {
  it('a rejected confirmation returns a reason and never navigates silently', () => {
    // Facility full.
    act(() => {
      for (let i = 0; i < 100; i++) {
        if (area('demo-faculty-a').occupiedBays >= area('demo-faculty-a').totalBays) break
        const bay = Object.values(useSimulationStore.getState().state.bays).find((b) => b.areaId === 'demo-faculty-a' && b.selectable && !b.hasVehicle)
        if (!bay) break
        simApply('arrival', 'demo-faculty-a', bay.id)
      }
    })
    const occupiedBefore = area('demo-faculty-a').occupiedBays
    const outcome = useParkingArrivalStore.getState().confirmArrival({
      destinationId: 'fsktm', areaId: 'demo-faculty-a', bayId: null, vehicleType: 'car',
    })
    expect(outcome.status).toBe('rejected')
    if (outcome.status === 'rejected') expect(outcome.advice).toMatch(/full/)
    expect(area('demo-faculty-a').occupiedBays).toBe(occupiedBefore)
    // An invalid bay (taken) is rejected, not substituted.
    const takenBay = Object.values(useSimulationStore.getState().state.bays).find((b) => b.areaId === 'demo-faculty-a' && b.hasVehicle)!.id
    const bayOutcome = useParkingArrivalStore.getState().confirmArrival({
      destinationId: 'fsktm', areaId: 'demo-faculty-a', bayId: takenBay, vehicleType: 'car',
    })
    expect(bayOutcome.status).toBe('rejected')
  })

  it('repeating the same confirmation does not duplicate occupancy; reset allows a fresh journey', () => {
    const before = area('demo-um-central').occupiedBays
    const first = useParkingArrivalStore.getState().confirmArrival({ destinationId: 'umcentral', areaId: 'demo-um-central', bayId: null, vehicleType: 'car' })
    expect(first.status).toBe('success')
    expect(area('demo-um-central').occupiedBays).toBe(before + 1)
    const repeat = useParkingArrivalStore.getState().confirmArrival({ destinationId: 'umcentral', areaId: 'demo-um-central', bayId: null, vehicleType: 'car' })
    expect(repeat.status).toBe('already-confirmed')
    expect(area('demo-um-central').occupiedBays).toBe(before + 1)
    // A new journey (reset) can complete to the same facility again.
    useParkingArrivalStore.getState().reset()
    const second = useParkingArrivalStore.getState().confirmArrival({ destinationId: 'umcentral', areaId: 'demo-um-central', bayId: null, vehicleType: 'car' })
    expect(second.status).toBe('success')
    expect(area('demo-um-central').occupiedBays).toBe(before + 2)
  })

  it('a re-outage after recovery notifies again (episode discipline, §2C)', () => {
    const raise = useNotificationStore.getState()
    act(() => { raise.raise({ kind: 'facility-unverified', areaId: 'demo-dtc-loop', areaName: 'DTC loop', title: 'outage 1', body: '', atMinutes: 620, episode: 1 }) })
    expect(useNotificationStore.getState().active?.title).toBe('outage 1')
    // Repeated identical state updates BEFORE dismissal never queue a
    // second notice — the active one is refreshed in place (same episode).
    act(() => { raise.raise({ kind: 'facility-unverified', areaId: 'demo-dtc-loop', areaName: 'DTC loop', title: 'outage 1', body: '', atMinutes: 621, episode: 1 }) })
    expect(useNotificationStore.getState().active?.title).toBe('outage 1')
    act(() => { useNotificationStore.getState().dismiss() })
    // The driver dismissed; a repeat of the SAME episode is not re-shown.
    act(() => { raise.raise({ kind: 'facility-unverified', areaId: 'demo-dtc-loop', areaName: 'DTC loop', title: 'outage 1', body: '', atMinutes: 622, episode: 1 }) })
    expect(useNotificationStore.getState().active).toBeNull()
    // A genuinely NEW occurrence (outage after recovery) notifies again.
    act(() => { raise.raise({ kind: 'facility-unverified', areaId: 'demo-dtc-loop', areaName: 'DTC loop', title: 'outage 2', body: '', atMinutes: 630, episode: 2 }) })
    expect(useNotificationStore.getState().active?.title).toBe('outage 2')
  })
})
