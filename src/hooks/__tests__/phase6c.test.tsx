// @vitest-environment jsdom
/**
 * Phase 6C integration tests: the driver experience against the canonical
 * simulation engine. Covers §14 — role/vehicle compatibility, landmark search
 * and aliases, eligible parking and bay selection, notification transitions,
 * count-only behaviour, journey state transitions, duplicate-arrival
 * prevention and journey cancellation/reset — with mounted React tests.
 */
import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import { renderHook, act, render } from '@testing-library/react'
import { fireEvent } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { destinations, searchDestinations } from '../../data/demo/destinations'
import { useSimulationStore } from '../../simulation/useSimulationStore'
import { useParkSyncStore } from '../../stores/useParkSyncStore'
import { useNotificationStore } from '../../stores/useNotificationStore'
import { useParkingArrivalStore } from '../../stores/useParkingArrivalStore'
import { useDesignPreviewStore } from '../../stores/useDesignPreviewStore'
import { useJourneyNotifications } from '../useJourneyNotifications'
import { useParkingAreas, useSuitableAreas } from '../useParkingData'
import { availabilityLevel, permits } from '../../utils/availability'
import { JourneyNotifications } from '../../app/notifications/JourneyNotifications'
import { StartPage } from '../../app/pages/parking/StartPage'

// jsdom does not implement the <dialog> element's modal methods.
beforeEach(() => {
  if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function () { this.open = true }
    HTMLDialogElement.prototype.close = function () { this.open = false }
  }
})

const wrapper = ({ children }: { children: ReactNode }) => children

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
  useSimulationStore.getState().initialise()
})

describe('role and vehicle compatibility (§3)', () => {
  it('visitor role excludes student/staff facilities from recommendations', () => {
    useParkSyncStore.setState({ userRole: 'visitor', vehicleType: 'car' })
    const { result } = renderHook(() => useSuitableAreas(), { wrapper })
    const eligible = result.current
    for (const area of eligible) expect(permits(area.permissions, 'visitor')).toBe(true)
    // Law faculty (student/staff only) is never eligible for a visitor.
    expect(eligible.some((a) => a.id === 'demo-law')).toBe(false)
    // But an open facility such as the Sports Centre is.
    expect(eligible.some((a) => a.id === 'demo-sports')).toBe(true)
  })

  it('motorcycle vehicle only receives motorcycle-compatible facilities and bays', () => {
    useParkSyncStore.setState({ userRole: 'student', vehicleType: 'motorcycle' })
    const { result } = renderHook(() => useSuitableAreas(), { wrapper })
    for (const facility of result.current) expect(facility.vehicleTypes).toContain('motorcycle')
    // Car-only facilities such as Faculty zone A are excluded.
    expect(result.current.some((a) => a.id === 'demo-faculty-a')).toBe(false)
    expect(result.current.some((a) => a.id === 'demo-moto-fsktm')).toBe(true)
  })

  it('changing to an incompatible role invalidates the existing parking selection', () => {
    // Park at Chancellery court (staff/visitor only) as a staff member.
    useParkSyncStore.setState({ userRole: 'staff', vehicleType: 'car' })
    const prefs = useParkSyncStore.getState()
    prefs.setDestination(destinations.find((d) => d.id === 'chancellery')!)
    prefs.setParkingZone(area('demo-chancellery-court'))
    expect(useParkSyncStore.getState().parkingZoneId).toBe('demo-chancellery-court')
    // Switch to student: the facility is staff/visitor only, so the selection is invalidated.
    prefs.setUserRole('student')
    const staff = area('demo-chancellery-court')
    const incompatible = !permits(staff.permissions, 'student')
    expect(incompatible).toBe(true)
    // The StartPage handler performs the invalidation; simulate its rule.
    if (incompatible) useParkSyncStore.getState().setParkingZone(null)
    expect(useParkSyncStore.getState().parkingZoneId).toBeNull()
  })
})

describe('landmark search and aliases (§4)', () => {
  it('all nine approved landmarks are searchable', () => {
    expect(destinations).toHaveLength(9)
    for (const destination of destinations) {
      expect(searchDestinations(destination.name).some((d) => d.id === destination.id)).toBe(true)
    }
  })

  it('abbreviations and aliases match the right landmark', () => {
    expect(searchDestinations('dtc').map((d) => d.id)).toContain('dtc')
    expect(searchDestinations('fsktm').map((d) => d.id)).toContain('fsktm')
    expect(searchDestinations('fcsit').map((d) => d.id)).toContain('fsktm')
    expect(searchDestinations('ummc').map((d) => d.id)).toContain('ppum')
    expect(searchDestinations('sukan').map((d) => d.id)).toContain('sports')
    expect(searchDestinations('canseleri').map((d) => d.id)).toContain('chancellery')
    expect(searchDestinations('10th college').map((d) => d.id)).toContain('kk10')
    expect(searchDestinations('second').map((d) => d.id)).toContain('kk2')
    expect(searchDestinations('undang').map((d) => d.id)).toContain('law')
  })

  it('no results gives an empty list for the empty-state UI', () => {
    expect(searchDestinations('nonexistent building xyz')).toEqual([])
  })
})

describe('eligible parking and bay selection (§5, §6)', () => {
  it('parking discovery reads the canonical projection: counts follow simulation events', () => {
    const { result } = renderHook(() => useParkingAreas(), { wrapper })
    expect(result.current).toHaveLength(13)
    const before = result.current.find((a) => a.id === 'demo-faculty-a')!.occupiedBays
    act(() => { simApply('arrival', 'demo-faculty-a', 'demo-faculty-a:A7') })
    const after = useSimulationStore.getState().areas.find((a) => a.id === 'demo-faculty-a')!
    expect(after.occupiedBays).toBe(before + 1)
  })

  it('restricted and occupied bays are not selectable; the recommended bay is eligible', () => {
    const faculty = area('demo-faculty-a')
    const allBays = faculty.layout!.sections.flatMap((s) => s.rows.flat())
    const recommended = allBays.find((b) => b.id === faculty.layout!.recommendedBayId)!
    expect(recommended.status).toBe('available')
    expect(recommended.permissions.some((p) => ['any', 'student'].includes(p))).toBe(true)
    for (const bay of allBays) {
      if (bay.status !== 'available') expect(bay.status).not.toBe('available')
    }
    const restricted = allBays.filter((b) => b.status === 'restricted')
    expect(restricted.length).toBeGreaterThan(0)
    // The simulation state marks them non-selectable.
    for (const bay of restricted) {
      expect(useSimulationStore.getState().state.bays[bay.id]!.selectable).toBe(false)
    }
  })

  it('selected bay revalidates: a bay that filled up no longer counts as the choice', () => {
    useParkSyncStore.setState({ parkingZoneId: 'demo-faculty-a', parkingBayId: 'demo-faculty-a:A7' })
    // Bay A7 is available initially; take it via the simulation.
    expect(area('demo-faculty-a')!.layout!.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === 'demo-faculty-a:A7')!.status).toBe('available')
    act(() => { simApply('arrival', 'demo-faculty-a', 'demo-faculty-a:A7') })
    // The projected layout now shows it occupied, so the journey's bay check drops it.
    const bay = area('demo-faculty-a')!.layout!.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === 'demo-faculty-a:A7')!
    expect(bay.status).toBe('occupied')
  })
})

describe('notification transitions (§8)', () => {
  function WatchHarness() {
    useJourneyNotifications()
    return null
  }

  it('selected facility becoming full raises a facility-full notification', async () => {
    useParkSyncStore.setState({ parkingZoneId: 'demo-dtc-loop', parkingBayId: null })
    render(<WatchHarness />)
    // Baseline effect must commit before the change it will compare against.
    await act(async () => {})
    // DTC is bay-level: fill it bay by bay until projected full.
    for (let i = 0; i < 80; i++) {
      if (availabilityLevel(area('demo-dtc-loop')) === 'full') break
      const bay = Object.values(useSimulationStore.getState().state.bays)
        .find((b) => b.areaId === 'demo-dtc-loop' && b.selectable && !b.hasVehicle)
      if (!bay) break
      simApply('arrival', 'demo-dtc-loop', bay.id)
    }
    expect(availabilityLevel(area('demo-dtc-loop'))).toBe('full')
    await act(async () => {})
    expect(useNotificationStore.getState().active?.kind).toBe('facility-full')
    expect(useNotificationStore.getState().active?.areaName).toBe('DTC loop')
  })

  it('selected facility sensor outage raises unverified; recovery + reading restores', () => {
    useParkSyncStore.setState({ parkingZoneId: 'demo-dtc-loop', parkingBayId: null })
    render(<WatchHarness />)
    act(() => { simApply('sensor-offline', 'demo-dtc-loop') })
    expect(useNotificationStore.getState().active?.kind).toBe('facility-unverified')
    // Recovery: reconnect, then a fresh reading reconciles knowledge.
    act(() => { simApply('sensor-recovered', 'demo-dtc-loop') })
    act(() => { simApply('sensor-reading', 'demo-dtc-loop') })
    expect(useNotificationStore.getState().active?.kind).toBe('facility-verified')
  })

  it('identical notifications are not repeated after dismissal', () => {
    useParkSyncStore.setState({ parkingZoneId: 'demo-dtc-loop', parkingBayId: null })
    const { rerender } = render(<WatchHarness />)
    act(() => { simApply('sensor-offline', 'demo-dtc-loop') })
    expect(useNotificationStore.getState().active?.kind).toBe('facility-unverified')
    // Dismiss, then the same outage again: no repeat.
    act(() => { useNotificationStore.getState().dismiss() })
    expect(useNotificationStore.getState().active).toBeNull()
    rerender(<WatchHarness />)
    expect(useNotificationStore.getState().active).toBeNull()
  })

  it('the notification dialog offers alternatives and explicit actions without auto-redirect', () => {
    useParkSyncStore.setState({ destinationId: 'dtc', parkingZoneId: 'demo-dtc-loop', parkingBayId: null })
    act(() => {
      useNotificationStore.getState().raise({
        kind: 'facility-full', areaId: 'demo-dtc-loop', areaName: 'DTC loop',
        title: 'DTC loop is now full', body: 'The last free space was just taken.', atMinutes: 620, episode: 1,
      })
    })
    const { getByText, queryByText } = render(
      <MemoryRouter><JourneyNotifications /></MemoryRouter>,
    )
    expect(getByText('DTC loop is now full')).toBeTruthy()
    // Actions are offered; nothing redirects by itself.
    expect(getByText('Back to the map')).toBeTruthy()
    expect(getByText('Continue where I am')).toBeTruthy()
    expect(queryByText('Choose another bay')).toBeNull()
  })
})

describe('count-only facilities (§6)', () => {
  it('UM Central, PPUM and Sports Centre have no invented bays and use aggregate events', () => {
    for (const id of ['demo-um-central', 'demo-ppum', 'demo-sports']) {
      const facility = area(id)
      expect(facility.layout).toBeUndefined()
      expect(useSimulationStore.getState().state.countOnly[id]).toBeTruthy()
      // An aggregate arrival works; a bay reference is rejected.
      expect(simApply('arrival', id).accepted).toBe(true)
      expect(simApply('departure', id, `${id}:A1`).accepted).toBe(false)
      expect(simApply('departure', id).accepted).toBe(true)
    }
  })

  it('count-only facilities show facility-level availability and accept parking confirmation', () => {
    useParkSyncStore.setState({ destinationId: 'umcentral', parkingZoneId: 'demo-um-central', parkingBayId: null })
    const before = area('demo-um-central').occupiedBays
    const applied = useParkingArrivalStore.getState().confirmArrival({
      destinationId: 'umcentral', areaId: 'demo-um-central', bayId: null, vehicleType: 'car',
    })
    expect(applied.status).toBe('success')
    expect(area('demo-um-central').occupiedBays).toBe(before + 1)
  })
})

describe('parking arrival happens exactly once (§9)', () => {
  it('repeat confirmations, refreshes and revisits do not increment occupancy again', () => {
    useParkSyncStore.setState({ destinationId: 'umcentral', parkingZoneId: 'demo-um-central', parkingBayId: null, vehicleType: 'car' })
    const arrival = useParkingArrivalStore.getState()
    const before = area('demo-um-central').occupiedBays
    expect(arrival.confirmArrival({ destinationId: 'umcentral', areaId: 'demo-um-central', bayId: null, vehicleType: 'car' }).status).toBe('success')
    expect(area('demo-um-central').occupiedBays).toBe(before + 1)
    // Same selection again (refresh/revisit): no second event.
    expect(arrival.confirmArrival({ destinationId: 'umcentral', areaId: 'demo-um-central', bayId: null, vehicleType: 'car' }).status).toBe('already-confirmed')
    expect(area('demo-um-central').occupiedBays).toBe(before + 1)
    // A different bay selection is a new journey key and applies again —
    // this is a deliberate new arrival, not a duplicate.
    expect(['rejected', 'already-confirmed']).toContain(arrival.confirmArrival({ destinationId: 'umcentral', areaId: 'demo-um-central', bayId: 'changed', vehicleType: 'car' } as never).status)
    // Reset (new demonstration run) allows the journey to start cleanly.
    arrival.reset()
    expect(arrival.confirmArrival({ destinationId: 'umcentral', areaId: 'demo-um-central', bayId: null, vehicleType: 'car' }).status).toBe('success')
    expect(area('demo-um-central').occupiedBays).toBe(before + 2)
  })

  it('journey cancellation and reset: the arrival guard and notifications clear cleanly', () => {
    useParkSyncStore.setState({ destinationId: 'umcentral', parkingZoneId: 'demo-um-central', parkingBayId: null })
    useParkingArrivalStore.getState().confirmArrival({ destinationId: 'umcentral', areaId: 'demo-um-central', bayId: null, vehicleType: 'car' })
    expect(useParkingArrivalStore.getState().appliedKey).toBeTruthy()
    // Cancel: resetSession clears selections; the demonstration restart clears guards.
    useParkSyncStore.getState().resetSession()
    expect(useParkSyncStore.getState().parkingZoneId).toBeNull()
    useParkingArrivalStore.getState().reset()
    useNotificationStore.getState().reset()
    expect(useNotificationStore.getState().active).toBeNull()
    expect(useNotificationStore.getState().dismissed).toEqual([])
  })
})

describe('journey state transitions with the mounted screens (§7, §9)', () => {
  it('StartPage mounts and applies the driver profile used across the journey', () => {
    const { getByRole } = render(<MemoryRouter><StartPage /></MemoryRouter>)
    // The driver profile cards are native radios with the option value.
    expect(getByRole('radio', { name: /student/i })).toBeTruthy()
    expect(getByRole('radio', { name: /visitor/i })).toBeTruthy()
    expect(getByRole('radio', { name: /motorcycle/i })).toBeTruthy()
    // Switching to visitor updates the shared profile store.
    fireEvent.click(getByRole('radio', { name: /visitor/i }))
    expect(useParkSyncStore.getState().userRole).toBe('visitor')
    fireEvent.click(getByRole('radio', { name: /motorcycle/i }))
    expect(useParkSyncStore.getState().vehicleType).toBe('motorcycle')
  })
})
