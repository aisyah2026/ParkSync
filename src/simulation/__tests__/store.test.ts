import { beforeEach, describe, expect, it } from 'vitest'
import { useParkSyncStore } from '../../stores/useParkSyncStore'
import { buildBaselineState, cloneState, createInitFromBaseline } from '../initialise'
import { projectAreas } from '../selectors'
import { useSimulationStore } from '../useSimulationStore'
import { demoAreas } from '../../data/demo/areas'

describe('simulation store', () => {
  it('initialises reproducibly: two runs with the same seed match', () => {
    const first = buildBaselineState(1234)
    const second = buildBaselineState(1234)
    expect(second).toEqual(first)
  })

  it('is initialised to the approved baseline at module load', () => {
    const { state, clock } = useSimulationStore.getState()
    expect(state.initialised).toBe(true)
    expect(clock.label).toBe('10:20 AM')
    expect(state.events).toHaveLength(0)
    expect(useSimulationStore.getState().areas).toHaveLength(demoAreas.length)
  })

  it('reset restores the baseline occupancy after changes', () => {
    const store = useSimulationStore.getState()
    // Mutate one bay and one count-only facility.
    const bayId = Object.keys(store.state.bays)[0]!
    useSimulationStore.setState((s) => ({
      state: {
        ...s.state,
        bays: { ...s.state.bays, [bayId]: { ...s.state.bays[bayId]!, hasVehicle: !s.state.bays[bayId]!.hasVehicle } },
        countOnly: { ...s.state.countOnly, 'demo-um-central': { ...s.state.countOnly['demo-um-central']!, lastVerifiedOccupied: 7 } },
      },
    }))
    expect(useSimulationStore.getState().state.countOnly['demo-um-central']!.lastVerifiedOccupied).toBe(7)
    useSimulationStore.getState().reset()
    const after = useSimulationStore.getState().state
    expect(after.countOnly['demo-um-central']!.lastVerifiedOccupied).not.toBe(7)
    expect(after).toEqual(buildBaselineState(after.seed))
  })

  it('deep-copies on init, so multiple initialisations share no mutable state', () => {
    const a = cloneState(buildBaselineState())
    const b = cloneState(buildBaselineState())
    const firstBayId = Object.keys(a.bays)[0]!
    a.bays[firstBayId]!.hasVehicle = !a.bays[firstBayId]!.hasVehicle
    expect(b.bays[firstBayId]!.hasVehicle).not.toBe(a.bays[firstBayId]!.hasVehicle)
    // Same for init inputs handed to the store.
    const initA = createInitFromBaseline()
    const initB = createInitFromBaseline()
    expect(initA.bays).not.toBe(initB.bays)
    expect(initA).toEqual(initB)
  })

  it('does not persist simulation state to localStorage', () => {
    useSimulationStore.getState().initialise(321)
    const stored = globalThis.localStorage?.getItem('parksync-simulation')
    expect(stored).toBeUndefined()
  })

  it('reset does not affect user preferences in useParkSyncStore', () => {
    const prefs = useParkSyncStore.getState()
    prefs.setUserRole('staff')
    prefs.setVehicleType('motorcycle')
    prefs.setDestination({ id: 'fsktm', name: 'FSKTM', category: 'faculty' })
    useSimulationStore.getState().reset()
    const after = useParkSyncStore.getState()
    expect(after.userRole).toBe('staff')
    expect(after.vehicleType).toBe('motorcycle')
    expect(after.destinationId).toBe('fsktm')
    // Restore defaults for other tests.
    after.setUserRole('student')
    after.setVehicleType('car')
    after.setDestination(null)
  })

  it('produces deterministic randoms through the store across resets', () => {
    useSimulationStore.getState().initialise(77)
    const seq1 = [useSimulationStore.getState().nextRandom(), useSimulationStore.getState().nextRandom()]
    useSimulationStore.getState().initialise(77)
    const seq2 = [useSimulationStore.getState().nextRandom(), useSimulationStore.getState().nextRandom()]
    expect(seq1).toEqual(seq2)
  })
})

describe('contract compatibility', () => {
  it('the projected dataset satisfies the existing ParkingArea[] contract shape', () => {
    const projected = projectAreas(buildBaselineState(), demoAreas)
    for (const area of projected) {
      expect(typeof area.id).toBe('string')
      expect(typeof area.name).toBe('string')
      expect(typeof area.totalBays).toBe('number')
      expect(typeof area.occupiedBays).toBe('number')
      expect(area.status).toBeDefined()
      expect(area.permissions.length).toBeGreaterThan(0)
      expect(area.image.src).toMatch(/^\/images\/app\//)
      expect(area.typicalDay.length).toBeGreaterThan(0)
      expect(area.forecast.length).toBeGreaterThan(0)
      if (area.layout) {
        expect(area.layout.sections.length).toBeGreaterThan(0)
        expect(
          area.layout.recommendedBayId === null || typeof area.layout.recommendedBayId === 'string',
        ).toBe(true)
      }
    }
  })

  it('projection preserves forecast and typical-day data untouched', () => {
    const projected = projectAreas(buildBaselineState(), demoAreas)
    for (const [i, area] of projected.entries()) {
      expect(area.forecast).toEqual(demoAreas[i]!.forecast)
      expect(area.typicalDay).toEqual(demoAreas[i]!.typicalDay)
      expect(area.accessNote).toBe(demoAreas[i]!.accessNote)
    }
  })
})

beforeEach(() => {
  useSimulationStore.getState().initialise()
})
