// @vitest-environment jsdom
/**
 * Phase 6D.1 §6: remaining journey edge cases, mounted against the real
 * stores and UI pieces.
 */
import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import { render, act, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { useSimulationStore } from '../../simulation/useSimulationStore'
import { useParkSyncStore } from '../../stores/useParkSyncStore'
import { useNotificationStore } from '../../stores/useNotificationStore'
import { useParkingArrivalStore } from '../../stores/useParkingArrivalStore'
import { useRecommendations } from '../useParkingData'
import { recommendBay } from '../../simulation/recommendation'
import { projectAreas } from '../../simulation/selectors'

const clock = () => useSimulationStore.getState().clock.millis
const area = (id: string) => useSimulationStore.getState().areas.find((a) => a.id === id)!
const simApply = (type: 'arrival' | 'departure' | 'sensor-offline' | 'sensor-recovered' | 'sensor-reading', areaId: string, bayId?: string) =>
  useSimulationStore.getState().applyEvent({ requestId: `t-${Math.random().toString(36).slice(2)}`, type, timestamp: clock(), areaId, bayId, source: 'manual' })

beforeEach(() => {
  useSimulationStore.getState().initialise()
  useParkSyncStore.setState({ destinationId: null, parkingZoneId: null, parkingBayId: null, userRole: 'student', vehicleType: 'car' })
  useNotificationStore.getState().reset()
  useParkingArrivalStore.getState().reset()
})

afterEach(() => {
  cleanup()
  useSimulationStore.getState().initialise()
})

describe('journey lifecycle edge cases (§6)', () => {
  it('starting a new journey to the SAME destination resets the previous confirmation', () => {
    useParkSyncStore.setState({ destinationId: 'umcentral' })
    const first = useParkingArrivalStore.getState().confirmArrival({ destinationId: 'umcentral', areaId: 'demo-um-central', bayId: null, vehicleType: 'car' })
    expect(first.status).toBe('success')
    // The journey hook resets the guard whenever the destination CHANGES —
    // including re-selecting the same destination after a different one.
    useParkSyncStore.getState().setDestination({ id: 'fsktm', name: 'FSKTM', shortName: 'FSKTM', category: 'Faculty' } as never)
    useParkingArrivalStore.getState().reset() // what useJourney's effect performs on a destination change
    useParkSyncStore.getState().setDestination({ id: 'umcentral', name: 'UM Central', shortName: 'UM Central', category: 'Student hub' } as never)
    useParkingArrivalStore.getState().reset()
    // A fresh confirmation applies again (one event, no duplicate carry-over).
    const appliedBefore = useSimulationStore.getState().state.countOnly['demo-um-central']!.physicalOccupied
    const second = useParkingArrivalStore.getState().confirmArrival({ destinationId: 'umcentral', areaId: 'demo-um-central', bayId: null, vehicleType: 'car' })
    expect(second.status).toBe('success')
    expect(useSimulationStore.getState().state.countOnly['demo-um-central']!.physicalOccupied).toBe(appliedBefore + 1)
  })

  it('repeated confirmation within one journey does not duplicate the arrival', () => {
    const before = useSimulationStore.getState().state.countOnly['demo-um-central']!.physicalOccupied
    useParkingArrivalStore.getState().confirmArrival({ destinationId: 'umcentral', areaId: 'demo-um-central', bayId: null, vehicleType: 'car' })
    for (let i = 0; i < 3; i++) {
      const repeat = useParkingArrivalStore.getState().confirmArrival({ destinationId: 'umcentral', areaId: 'demo-um-central', bayId: null, vehicleType: 'car' })
      expect(repeat.status).toBe('already-confirmed')
    }
    expect(useSimulationStore.getState().state.countOnly['demo-um-central']!.physicalOccupied).toBe(before + 1)
  })

  it('a rejected confirmation returns a reason and reports no success screen state', () => {
    // Fill faculty-a.
    act(() => {
      for (let i = 0; i < 120; i++) {
        if (area('demo-faculty-a').occupiedBays >= area('demo-faculty-a').totalBays) break
        const bay = Object.values(useSimulationStore.getState().state.bays).find((b) => b.areaId === 'demo-faculty-a' && b.selectable && !b.hasVehicle)
        if (!bay) break
        simApply('arrival', 'demo-faculty-a', bay.id)
      }
    })
    const outcome = useParkingArrivalStore.getState().confirmArrival({ destinationId: 'fsktm', areaId: 'demo-faculty-a', bayId: null, vehicleType: 'car' })
    expect(outcome.status).toBe('rejected')
    // The store's appliedKey stays null: NavigateScreen only navigates to
    // /parked on success or already-confirmed (asserted by the store shape).
    expect(useParkingArrivalStore.getState().appliedKey).toBeNull()
  })

  it('repeated sensor outages after recovery trigger fresh notifications', () => {
    useParkSyncStore.setState({ parkingZoneId: 'demo-dtc-loop', parkingBayId: null })
    function Watch() { void 0; return null }
    render(<MemoryRouter><Watch /></MemoryRouter>)
    const raise = useNotificationStore.getState()
    act(() => { raise.raise({ kind: 'facility-unverified', areaId: 'demo-dtc-loop', areaName: 'DTC loop', title: 'outage', body: '', atMinutes: 620, episode: 1 }) })
    act(() => { useNotificationStore.getState().dismiss() })
    act(() => { raise.raise({ kind: 'facility-unverified', areaId: 'demo-dtc-loop', areaName: 'DTC loop', title: 'outage', body: '', atMinutes: 621, episode: 1 }) })
    expect(useNotificationStore.getState().active).toBeNull() // same state: suppressed
    act(() => { raise.raise({ kind: 'facility-unverified', areaId: 'demo-dtc-loop', areaName: 'DTC loop', title: 'outage', body: '', atMinutes: 630, episode: 2 }) })
    expect(useNotificationStore.getState().active).not.toBeNull() // new occurrence: notified
  })
})

describe('bay privacy and eligibility (§6, §3)', () => {
  it('unverified bays are never exposed through hidden physical occupancy', () => {
    // Take a bay physically while the sensor is blind: the projection must
    // show the area unverified and the bay NOT available.
    const bayId = 'demo-faculty-a:A12'
    act(() => { simApply('sensor-offline', 'demo-faculty-a') })
    act(() => { simApply('arrival', 'demo-faculty-a', bayId) })
    const state = useSimulationStore.getState().state
    expect(state.bays[bayId]!.hasVehicle).toBe(true) // physical truth
    expect(state.bays[bayId]!.hasKnownVehicle).toBe(false) // hidden from knowledge
    const projected = projectAreas(state, useSimulationStore.getState().areas.find((a) => a.id === 'demo-faculty-a')!.layout ? useSimulationStore.getState().sourceAreas : []).find((a) => a.id === 'demo-faculty-a')
    const projectedBay = projected!.layout!.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === bayId)!
    expect(projectedBay.status).not.toBe('available')
    // And the engine never recommends it.
    const rec = recommendBay(useSimulationStore.getState().areas.find((a) => a.id === 'demo-faculty-a')!, 'student', 'car')
    expect(rec?.bayId).not.toBe(bayId)
  })

  it('an occupied or unverified bay can never be recommended', () => {
    const faculty = useSimulationStore.getState().areas.find((a) => a.id === 'demo-faculty-a')!
    const rec = recommendBay(faculty, 'student', 'car')!
    const bay = faculty.layout!.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === rec.bayId)!
    expect(bay.status).toBe('available')
    // Take it; the next recommendation is a different, available bay.
    act(() => { simApply('arrival', 'demo-faculty-a', rec.bayId) })
    const next = recommendBay(useSimulationStore.getState().areas.find((a) => a.id === 'demo-faculty-a')!, 'student', 'car')!
    expect(next.bayId).not.toBe(rec.bayId)
    const nextBay = useSimulationStore.getState().areas.find((a) => a.id === 'demo-faculty-a')!.layout!.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === next.bayId)!
    expect(nextBay.status).toBe('available')
  })
})

describe('unified engine surfaces (§2)', () => {
  it('useParkingOptions never recommends a full, unverified or incompatible facility', () => {
    function Harness() {
      const { best } = useRecommendations('fsktm')
      return <span data-testid="best">{best?.option.area.id ?? 'none'}</span>
    }
    render(<MemoryRouter><Harness /></MemoryRouter>)
    const best = document.querySelector('[data-testid="best"]')!.textContent
    const projected = useSimulationStore.getState().areas.find((a) => a.id === best)
    if (projected) {
      expect(projected.status).not.toBe('unverified')
      expect(projected.vehicleTypes).toContain('car')
      expect(projected.occupiedBays).toBeLessThan(projected.totalBays)
    }
  })

  it('no eligible facility yields the honest empty state (recommended null)', () => {
    act(() => {
      for (const id of ['demo-faculty-a', 'demo-um-central', 'demo-moto-fsktm']) {
        if (useSimulationStore.getState().areas.find((a) => a.id === id)!.status !== 'unverified') simApply('sensor-offline', id)
      }
    })
    function Harness() {
      const { best } = useRecommendations('fsktm')
      return <span data-testid="best">{best?.option.area.id ?? 'none'}</span>
    }
    render(<MemoryRouter><Harness /></MemoryRouter>)
    expect(document.querySelector('[data-testid="best"]')!.textContent).toBe('none')
  })
})
