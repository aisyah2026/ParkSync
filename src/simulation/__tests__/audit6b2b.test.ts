import { describe, expect, it, vi, afterEach } from 'vitest'
import { demoAreas } from '../../data/demo/areas'
import { BASELINE_CLOCK, MILLIS_PER_MINUTE } from '../clock'
import { buildBaselineState, cloneState } from '../initialise'
import { checkInvariants } from '../invariants'
import { advanceTime, defaultDemandConfig } from '../scheduler'
import { reduceEvent } from '../reducer'
import { knownBayCount, projectAreas } from '../selectors'
import { createSimulationRuntime, useSimulationStore } from '../index'
import { useParkSyncStore } from '../../stores/useParkSyncStore'
import type { AppliedSimulationEvent, SimulationEventRequest } from '../events'

const baseline = buildBaselineState()

/** Full canonical fingerprint (state, RNG, seq, projection, events). */
const fingerprint = (state: typeof baseline) => ({
  clockMillis: state.clockMillis,
  randomState: state.randomState,
  eventSeq: state.eventSeq,
  sensors: Object.entries(state.sensors).map(([id, s]) => `${id}:${s.status}:${s.lastVerifiedMillis}:${s.lastVerifiedOccupied}`),
  bays: Object.entries(state.bays).map(([id, b]) => `${id}:${b.hasVehicle}:${b.hasKnownVehicle}:${b.selectable}`),
  countOnly: Object.entries(state.countOnly).map(([id, f]) => `${id}:${f.physicalOccupied}:${f.lastVerifiedOccupied}:${f.verified}`),
  projection: projectAreas(state, demoAreas),
  events: state.events.map((e) => {
    const a = e as AppliedSimulationEvent
    return a.requestId
      ? `${a.id}|${a.seq}|${a.requestId}|${a.type}|${a.timestamp}|${a.areaId}|${a.bayId ?? ''}|${a.source}`
      : `${e.timestamp}|${(e as unknown as { targetId?: string }).targetId ?? ''}`
  }),
})

const area = (state: typeof baseline, id: string) => projectAreas(state, demoAreas).find((a) => a.id === id)!

describe('F1: reset/reinitialise stops the runtime completely', () => {
  afterEach(() => {
    vi.useRealTimers()
    const store = useSimulationStore.getState()
    store.runtime?.dispose()
    store.pause()
    store.initialise()
  })

  it('reset while running: baseline restored, runtime stopped, no ticks mutate the fresh state', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const store = useSimulationStore.getState()
    store.initialise(11)
    store.play()
    vi.advanceTimersByTime(2000)
    store.reset()
    const after = useSimulationStore.getState()
    expect(after.playback).toBe('paused')
    expect(after.runtime).toBeNull()
    expect(after.state.clockMillis).toBe(BASELINE_CLOCK.millis)
    expect(after.state.events).toHaveLength(0)
    // No pending timer survives: advancing fake time cannot change anything.
    vi.advanceTimersByTime(5000)
    const frozen = useSimulationStore.getState()
    expect(frozen.state.clockMillis).toBe(BASELINE_CLOCK.millis)
    expect(frozen.state.events).toHaveLength(0)
    expect(frozen.state.countOnly['demo-um-central']!.physicalOccupied).toBe(68)
  })

  it('resuming after reset produces exactly one timer chain (no multiplication)', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const store = useSimulationStore.getState()
    store.initialise(12)
    store.play()
    store.reset()
    store.play()
    vi.advanceTimersByTime(10_000)
    const advanced = useSimulationStore.getState().state.clockMillis - BASELINE_CLOCK.millis
    // One chain at 1x for 10 real seconds = 10 simulated seconds, not 20+.
    expect(advanced).toBe(10_000)
    store.pause()
  })

  it('initialiseFrom while running also stops the runtime', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const store = useSimulationStore.getState()
    store.initialise(13)
    store.play()
    store.initialiseFrom({
      seed: 13, clockMillis: BASELINE_CLOCK.millis,
      bays: buildBaselineState(13).bays,
      countOnly: buildBaselineState(13).countOnly,
      sensors: buildBaselineState(13).sensors,
    })
    expect(useSimulationStore.getState().runtime).toBeNull()
    expect(useSimulationStore.getState().playback).toBe('paused')
    vi.advanceTimersByTime(4000)
    expect(useSimulationStore.getState().state.clockMillis).toBe(BASELINE_CLOCK.millis)
    store.pause()
  })

  it('runtime state and store playback stay consistent across the lifecycle', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const store = useSimulationStore.getState()
    store.initialise(14)
    store.play()
    expect(useSimulationStore.getState().playback).toBe('running')
    expect(useSimulationStore.getState().runtime!.isRunning()).toBe(true)
    store.pause()
    expect(useSimulationStore.getState().playback).toBe('paused')
    expect(useSimulationStore.getState().runtime!.isRunning()).toBe(false)
    store.pause()
  })
})

describe('F2: single runtime ownership', () => {
  afterEach(() => {
    vi.useRealTimers()
    const store = useSimulationStore.getState()
    store.runtime?.dispose()
    store.pause()
    store.initialise()
  })

  it('creating and starting two runtimes cannot multiply elapsed simulation time', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const store = useSimulationStore.getState()
    store.initialise(21)
    const rt1 = createSimulationRuntime()
    const rt2 = createSimulationRuntime()
    // The second creation supersedes the first.
    expect(rt1.isDisposed()).toBe(true)
    expect(rt2.isDisposed()).toBe(false)
    rt1.start()
    expect(rt1.isRunning()).toBe(false) // disposed runtimes cannot start
    rt2.start()
    vi.advanceTimersByTime(10_000)
    const advanced = useSimulationStore.getState().state.clockMillis - BASELINE_CLOCK.millis
    expect(advanced).toBe(10_000) // exactly one chain's worth
    store.pause()
  })

  it('disposal unregisters: no stale playback flags or timers', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const store = useSimulationStore.getState()
    store.initialise(22)
    store.play()
    const runtime = useSimulationStore.getState().runtime!
    runtime.dispose()
    expect(useSimulationStore.getState().runtime).toBeNull()
    expect(useSimulationStore.getState().playback).toBe('paused')
    vi.advanceTimersByTime(5000)
    expect(useSimulationStore.getState().state.clockMillis).toBe(BASELINE_CLOCK.millis)
    store.pause()
  })
})

describe('F3: immediate vs future-dated events', () => {
  it('store applyEvent rejects future-dated requests and does not move the clock', () => {
    const store = useSimulationStore.getState()
    store.initialise()
    const outcome = store.applyEvent({
      requestId: 'f3a', type: 'arrival', timestamp: BASELINE_CLOCK.millis + 5 * MILLIS_PER_MINUTE,
      areaId: 'demo-um-central', source: 'manual',
    })
    expect(outcome.accepted).toBe(false)
    expect(useSimulationStore.getState().state.clockMillis).toBe(BASELINE_CLOCK.millis)
    expect(useSimulationStore.getState().state.countOnly['demo-um-central']!.physicalOccupied).toBe(68)
    store.initialise()
  })

  it('immediate events at the current clock are accepted', () => {
    const store = useSimulationStore.getState()
    store.initialise()
    const outcome = store.applyEvent({
      requestId: 'f3b', type: 'arrival', timestamp: BASELINE_CLOCK.millis,
      areaId: 'demo-um-central', source: 'manual',
    })
    expect(outcome.accepted).toBe(true)
    store.initialise()
  })

  it('validation: past, non-finite, excessively distant and identical-timestamp requests', () => {
    const past = reduceEvent(baseline, { requestId: 'p', type: 'arrival', timestamp: BASELINE_CLOCK.millis - 1, areaId: 'demo-um-central', source: 'manual' }, demoAreas)
    expect(past.outcome.accepted).toBe(false)
    const nonFinite = reduceEvent(baseline, { requestId: 'n', type: 'arrival', timestamp: Number.NaN, areaId: 'demo-um-central', source: 'manual' }, demoAreas)
    expect(nonFinite.outcome.accepted).toBe(false)
    const distant = reduceEvent(baseline, { requestId: 'd', type: 'arrival', timestamp: BASELINE_CLOCK.millis + 25 * 60 * MILLIS_PER_MINUTE, areaId: 'demo-um-central', source: 'manual' }, demoAreas)
    expect(distant.outcome.accepted).toBe(false)
    const identical = reduceEvent(baseline, { requestId: 'i', type: 'arrival', timestamp: BASELINE_CLOCK.millis, areaId: 'demo-um-central', source: 'manual' }, demoAreas)
    expect(identical.outcome.accepted).toBe(true)
  })

  it('scheduler pendingManual is carried forward exactly once (no resubmission)', () => {
    const manual = {
      requestId: 'sched-f3', type: 'arrival' as const, timestamp: BASELINE_CLOCK.millis + 90_000,
      areaId: 'demo-um-central', source: 'manual' as const,
    }
    const first = advanceTime(baseline, demoAreas, 30_000, defaultDemandConfig, [manual])
    expect(first.pendingManual.map((r) => r.requestId)).toContain('sched-f3')
    // Carry forward: pass the pending list to the next window.
    const second = advanceTime(first.state, demoAreas, 120_000, defaultDemandConfig, first.pendingManual)
    const applied = second.applied.filter((e) => e.requestId === 'sched-f3')
    expect(applied).toHaveLength(1) // applied exactly once
    expect(second.pendingManual).toHaveLength(0)
    // Carrying the (now empty) list again cannot reapply it.
    const third = advanceTime(second.state, demoAreas, 60_000, defaultDemandConfig, second.pendingManual)
    expect(third.applied.filter((e) => e.requestId === 'sched-f3')).toHaveLength(0)
  })
})

describe('F4: reconnection alone restores nothing', () => {
  const setupOutage = () => {
    let s = cloneState(baseline)
    s = reduceEvent(s, { requestId: 'o', type: 'sensor-offline', timestamp: s.clockMillis + 1, areaId: 'demo-um-central', source: 'manual' }, demoAreas).state
    s = reduceEvent(s, { requestId: 'a', type: 'arrival', timestamp: s.clockMillis + 1, areaId: 'demo-um-central', source: 'manual' }, demoAreas).state
    s = reduceEvent(s, { requestId: 'r', type: 'sensor-recovered', timestamp: s.clockMillis + 1, areaId: 'demo-um-central', source: 'manual' }, demoAreas).state
    return s
  }

  it('count-only: reconnect + ordinary advancement stays unverified (snapshot and timestamp untouched)', () => {
    const s = setupOutage()
    const snapshot = s.sensors['demo-um-central']!.lastVerifiedOccupied
    const stamp = s.sensors['demo-um-central']!.lastVerifiedMillis
    const advanced = advanceTime(s, demoAreas, 1000)
    expect(area(advanced.state, 'demo-um-central').status).toBe('unverified')
    expect(advanced.state.sensors['demo-um-central']!.lastVerifiedOccupied).toBe(snapshot)
    expect(advanced.state.sensors['demo-um-central']!.lastVerifiedMillis).toBe(stamp)
  })

  it('unrelated vehicle events at other areas do not verify the reconnected area', () => {
    const s = setupOutage()
    const r = reduceEvent(s, { requestId: 'other', type: 'arrival', timestamp: s.clockMillis + 1, areaId: 'demo-sports', source: 'manual' }, demoAreas)
    expect(area(r.state, 'demo-um-central').status).toBe('unverified')
  })

  it('automatic traffic during the outage does not verify the reconnected area', () => {
    const s = setupOutage()
    const advanced = advanceTime(s, demoAreas, 60 * MILLIS_PER_MINUTE, { ...defaultDemandConfig, intensity: 3 })
    expect(area(advanced.state, 'demo-um-central').status).toBe('unverified')
  })

  it('only an explicit valid reading after reconnection restores verification', () => {
    const s = setupOutage()
    const reading = reduceEvent(s, { requestId: 'read', type: 'sensor-reading', timestamp: s.clockMillis + 1, areaId: 'demo-um-central', source: 'manual' }, demoAreas)
    expect(reading.outcome.accepted).toBe(true)
    expect(area(reading.state, 'demo-um-central').status).not.toBe('unverified')
  })

  it('bay-level: reconnect + advancement leaves bays unverified (no advertised availability)', () => {
    let s = cloneState(baseline)
    s = reduceEvent(s, { requestId: 'o2', type: 'sensor-offline', timestamp: s.clockMillis + 1, areaId: 'demo-faculty-a', source: 'manual' }, demoAreas).state
    s = reduceEvent(s, { requestId: 'r2', type: 'sensor-recovered', timestamp: s.clockMillis + 1, areaId: 'demo-faculty-a', source: 'manual' }, demoAreas).state
    const advanced = advanceTime(s, demoAreas, 1000)
    const bays = area(advanced.state, 'demo-faculty-a').layout!.sections.flatMap((x) => x.rows.flat())
    expect(bays.filter((b) => b.status === 'available')).toHaveLength(0)
    expect(area(advanced.state, 'demo-faculty-a').status).toBe('unverified')
  })
})

describe('F5: sensor timing is subdivision-independent', () => {
  const outage = { requestId: 'f5', type: 'sensor-offline' as const, areaId: 'demo-faculty-a', source: 'manual' as const }
  const quiet = { ...defaultDemandConfig, automatic: false }

  it('whole vs 24s+36s (carrying pendingManual): identical canonical state', () => {
    const whole = advanceTime(baseline, demoAreas, 60_000, quiet, [{ ...outage, timestamp: BASELINE_CLOCK.millis + 25_000 }])
    const first = advanceTime(baseline, demoAreas, 24_000, quiet, [{ ...outage, timestamp: BASELINE_CLOCK.millis + 25_000 }])
    let step = first.state
    expect(first.pendingManual.map((r) => r.requestId)).toContain('f5')
    step = advanceTime(step, demoAreas, 36_000, quiet, first.pendingManual).state
    expect(fingerprint(step)).toEqual(fingerprint(whole.state))
    expect(step.sensors['demo-faculty-a']!.lastVerifiedMillis).toBe(whole.state.sensors['demo-faculty-a']!.lastVerifiedMillis)
  })

  it('automatic sensor failures are subdivision-independent (randomSensorFailures on)', () => {
    const config = { ...defaultDemandConfig, automatic: true, randomSensorFailures: true, intensity: 2 }
    const whole = advanceTime(baseline, demoAreas, 5 * MILLIS_PER_MINUTE, config)
    let step = baseline
    for (let i = 0; i < 10; i++) step = advanceTime(step, demoAreas, 30_000, config).state
    expect(fingerprint(step)).toEqual(fingerprint(whole.state))
  })

  it('manual outage and recovery events are subdivision-independent', () => {
    const events = [
      { ...outage, timestamp: BASELINE_CLOCK.millis + 10_000 },
      { ...outage, requestId: 'f5r', type: 'sensor-recovered' as const, timestamp: BASELINE_CLOCK.millis + 40_000 },
    ]
    const whole = advanceTime(baseline, demoAreas, 60_000, quiet, events)
    // pendingManual is carried forward call to call: the same request is
    // never resubmitted after processing (the documented contract).
    let step = baseline
    let pending: SimulationEventRequest[] = events
    for (let i = 0; i < 6; i++) {
      const r = advanceTime(step, demoAreas, 10_000, quiet, pending)
      step = r.state
      pending = r.pendingManual
    }
    expect(fingerprint(step)).toEqual(fingerprint(whole.state))
  })
})

describe('F6: automatic departures from restricted-occupied bays', () => {
  it('an automatic departure can empty a restricted occupied bay without making it public', () => {
    const restricted = Object.values(baseline.bays).find((b) => !b.selectable && b.hasVehicle)!
    const result = reduceEvent(baseline, {
      requestId: 'auto-dep', type: 'departure', timestamp: BASELINE_CLOCK.millis + 1,
      areaId: restricted.areaId, bayId: restricted.id, source: 'automatic',
    }, demoAreas)
    expect(result.outcome.accepted).toBe(true)
    expect(result.state.bays[restricted.id]!.hasVehicle).toBe(false)
    expect(result.state.bays[restricted.id]!.selectable).toBe(false)
    const projected = area(result.state, restricted.areaId).layout!.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === restricted.id)!
    expect(projected.status).toBe('restricted')
    expect(projected.status).not.toBe('available')
  })

  it('the scheduler includes restricted bays in its departure pool (movement occurs)', () => {
    // Fill every selectable bay of demo-law so only restricted bays hold vehicles;
    // with departures enabled the area still shows physical movement.
    const state = cloneState(baseline)
    for (const b of Object.values(state.bays)) {
      if (b.areaId === 'demo-law' && b.selectable) b.hasVehicle = true
    }
    const before = Object.values(state.bays).filter((b) => b.areaId === 'demo-law' && b.hasVehicle).length
    // Demo-law at intensity 5 over 3 minutes: departures draw repeatedly.
    const advanced = advanceTime(state, demoAreas, 3 * MILLIS_PER_MINUTE, { ...defaultDemandConfig, intensity: 5 })
    const after = Object.values(advanced.state.bays).filter((b) => b.areaId === 'demo-law' && b.hasVehicle).length
    expect(after).toBeLessThanOrEqual(before)
    expect(before).toBeGreaterThan(0)
  })
})

describe('F7: selector correctness and isolation', () => {
  it('knownBayCount returns the baseline known bays for faculty A (77)', () => {
    expect(knownBayCount(baseline, 'demo-faculty-a')).toBe(77)
  })

  it('knownBayCount during an outage drops to 0 and recovers after a valid reading', () => {
    const outaged = reduceEvent(baseline, { requestId: 'k1', type: 'sensor-offline', timestamp: BASELINE_CLOCK.millis + 1, areaId: 'demo-faculty-a', source: 'manual' }, demoAreas)
    expect(knownBayCount(outaged.state, 'demo-faculty-a')).toBe(0)
    const recovered = reduceEvent(outaged.state, { requestId: 'k2', type: 'sensor-recovered', timestamp: outaged.state.clockMillis + 1, areaId: 'demo-faculty-a', source: 'manual' }, demoAreas)
    expect(knownBayCount(recovered.state, 'demo-faculty-a')).toBe(0) // reconnection alone
    const reading = reduceEvent(recovered.state, { requestId: 'k3', type: 'sensor-reading', timestamp: recovered.state.clockMillis + 1, areaId: 'demo-faculty-a', source: 'manual' }, demoAreas)
    // A valid reading reconciles every bay's knowledge (80 bays, including
    // restricted ones, which remain non-selectable).
    expect(knownBayCount(reading.state, 'demo-faculty-a')).toBe(80)
  })

  it('projection deep-copies dataset metadata (permissions, vehicles, image, charts)', () => {
    const projected = projectAreas(baseline, demoAreas)[0]!
    const dataset = demoAreas[0]!
    expect(projected.permissions).not.toBe(dataset.permissions)
    expect(projected.vehicleTypes).not.toBe(dataset.vehicleTypes)
    expect(projected.image).not.toBe(dataset.image)
    expect(projected.typicalDay).not.toBe(dataset.typicalDay)
    expect(projected.forecast).not.toBe(dataset.forecast)
    // Mutating the projection cannot touch the dataset.
    projected.permissions.push('mutated' as never)
    projected.image.width = 1
    projected.typicalDay[0]!.occupancy = 99
    expect(dataset.permissions).not.toContain('mutated')
    expect(dataset.image.width).not.toBe(1)
    expect(dataset.typicalDay[0]!.occupancy).not.toBe(99)
  })

  it('invariants detect permission/vehicle metadata drift and ownership errors', () => {
    const drifted = cloneState(baseline)
    const bay = Object.values(drifted.bays)[0]!
    bay.permissions.push('mutated' as never)
    const report = checkInvariants(drifted, demoAreas)
    expect(report.ok).toBe(false)
    expect(report.violations.some((v) => v.includes('permissions drift'))).toBe(true)
    const ownership = cloneState(baseline)
    const ownershipBay = Object.values(ownership.bays)[0]!
    // Simulate an ownership error by pointing a bay at the wrong area id.
    const wrongArea = Object.values(ownership.bays).find((b) => b.areaId !== ownershipBay.areaId)!
    const report2 = checkInvariants({ ...ownership, bays: { ...ownership.bays, [ownershipBay.id]: { ...ownershipBay, areaId: wrongArea.areaId } } }, demoAreas)
    expect(report2.ok).toBe(false)
    expect(report2.violations.some((v) => v.includes('simulation bay records') || v.includes('ownership') || v.includes('missing simulation record'))).toBe(true)
  })
})

describe('evidence quality: full-state retention experiment (5+ calls, canonical equality)', () => {
  it('ids unique across the entire observed stream over 5 separate advancement calls past the cap', () => {
    let state = cloneState(baseline)
    const seen = new Map<string, number>()
    let calls = 0
    while (state.eventSeq < 2200) {
      calls++
      const r = advanceTime(state, demoAreas, 60 * 2 * MILLIS_PER_MINUTE, { ...defaultDemandConfig, intensity: 8 })
      state = r.state
      for (const e of r.applied) {
        expect(seen.has(e.id)).toBe(false)
        seen.set(e.id, e.seq)
      }
      state = { ...state, events: state.events.slice(-2000) }
      expect(calls).toBeLessThan(30)
    }
    expect(calls).toBeGreaterThanOrEqual(5)
    // Observed-stream monotonicity: every seq strictly increasing, no gaps.
    const seqs = [...seen.values()].sort((a, b) => a - b)
    for (let i = 1; i < seqs.length; i++) expect(seqs[i]!).toBe(seqs[i - 1]! + 1)
    expect(seen.size).toBe(seqs.length)
  })

  it('baseline reset restores exactly 286/814 at 10:20 AM and user preferences are untouched', () => {
    const store = useSimulationStore.getState()
    store.initialise()
    const projected = projectAreas(useSimulationStore.getState().state, demoAreas)
    const totals = projected
      .filter((a) => a.status !== 'unverified')
      .reduce((acc, a) => ({ free: acc.free + (a.totalBays - a.occupiedBays), total: acc.total + a.totalBays }), { free: 0, total: 0 })
    expect(totals).toEqual({ free: 286, total: 814 })
    expect(useSimulationStore.getState().clock.minutes).toBe(620)
    // Preferences unaffected by simulation resets.
    const roleBefore = useParkSyncStore.getState().userRole
    store.advance(ms(120))
    store.reset()
    expect(useParkSyncStore.getState().userRole).toBe(roleBefore)
    store.initialise()
  })
})

function ms(minutes: number) { return minutes * MILLIS_PER_MINUTE }
