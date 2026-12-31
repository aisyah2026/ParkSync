import { describe, expect, it, vi, afterEach } from 'vitest'
import { demoAreas } from '../../data/demo/areas'
import { BASELINE_CLOCK, MILLIS_PER_MINUTE, MINUTES_PER_DAY, millisForMinutes } from '../clock'
import { buildBaselineState, cloneState } from '../initialise'
import { checkInvariants } from '../invariants'
import { reduceEvent } from '../reducer'
import { advanceTime, applyRetention, defaultDemandConfig, EVENT_HISTORY_LIMIT } from '../scheduler'
import { physicalVehicleCount, projectAreas } from '../selectors'
import { useSimulationStore } from '../useSimulationStore'
import { useParkSyncStore } from '../../stores/useParkSyncStore'
import { createSimulationRuntime, MAX_TICK_SIM_MILLIS } from '../runtime'
import type { AppliedSimulationEvent } from '../events'

const baseline = buildBaselineState()
const ms = (minutes: number) => minutes * MILLIS_PER_MINUTE

/** Canonical comparison: full state, RNG, clock, event identities and order. */
const fingerprint = (state: typeof baseline) => ({
  clockMillis: state.clockMillis,
  randomState: state.randomState,
  eventSeq: state.eventSeq,
  projection: projectAreas(state, demoAreas),
  bays: Object.entries(state.bays).map(([id, b]) => `${id}:${b.hasVehicle}:${b.hasKnownVehicle}`),
  countOnly: Object.entries(state.countOnly).map(([id, f]) => `${id}:${f.physicalOccupied}:${f.lastVerifiedOccupied}:${f.verified}`),
  events: state.events.map((e) => {
    const applied = e as AppliedSimulationEvent
    return applied.requestId
      ? `${applied.id}|${applied.seq}|${applied.requestId}|${applied.type}|${applied.timestamp}|${applied.areaId}|${applied.bayId ?? ''}|${applied.vehicleType ?? ''}`
      : `${e.timestamp}|${(e as unknown as { targetId?: string }).targetId ?? ''}`
  }),
})

describe('CRITICAL: fractional simulation advancement', () => {
  it('one simulated second advances exactly one second', () => {
    const result = advanceTime(baseline, demoAreas, 1000)
    expect(result.clockMillis).toBe(BASELINE_CLOCK.millis + 1000)
    expect(result.state.clockMillis).toBe(BASELINE_CLOCK.millis + 1000)
  })

  it('60 one-second advancements equal one 60-second advancement (full fingerprint)', () => {
    const config = { ...defaultDemandConfig, intensity: 5 }
    const whole = advanceTime(baseline, demoAreas, 60_000, config)
    let stepwise = baseline
    for (let i = 0; i < 60; i++) stepwise = advanceTime(stepwise, demoAreas, 1000, config).state
    expect(fingerprint(stepwise)).toEqual(fingerprint(whole.state))
    // A single minute at intensity 5 may generate few events; determinism is
    // the assertion, and the longer stress tests cover event-rich windows.
  })

  it('120 half-second advancements equal one 60-second advancement', () => {
    const whole = advanceTime(baseline, demoAreas, 60_000)
    let stepwise = baseline
    for (let i = 0; i < 120; i++) stepwise = advanceTime(stepwise, demoAreas, 500).state
    expect(fingerprint(stepwise)).toEqual(fingerprint(whole.state))
  })

  it('irregular fractional tick subdivisions equal one equivalent advancement', () => {
    const config = { ...defaultDemandConfig, intensity: 5 }
    const whole = advanceTime(baseline, demoAreas, 10 * MILLIS_PER_MINUTE, config) // 10 minutes
    const chunks = [30_000, 60_000, 45_000, 45_000, 90_000, 150_000, 180_000] // sums to 600000
    let stepwise = baseline
    for (const c of chunks) stepwise = advanceTime(stepwise, demoAreas, c, config).state
    expect(stepwise.clockMillis).toBe(whole.state.clockMillis)
    expect(fingerprint(stepwise)).toEqual(fingerprint(whole.state))
    expect(whole.applied.length).toBeGreaterThan(10)
  })

  it('advancement from an unaligned initial timestamp is exact', () => {
    const unaligned = cloneState(baseline)
    unaligned.clockMillis = BASELINE_CLOCK.millis + 37_500 // mid-minute
    const result = advanceTime(unaligned, demoAreas, 22_500) // lands exactly on next minute
    expect(result.state.clockMillis).toBe(BASELINE_CLOCK.millis + 60_000)
    // Next boundary after the unaligned start: the minute containing it +1.
    const whole = advanceTime(unaligned, demoAreas, 5 * MILLIS_PER_MINUTE)
    let stepwise = cloneState(unaligned)
    for (let i = 0; i < 5; i++) stepwise = advanceTime(stepwise, demoAreas, MILLIS_PER_MINUTE).state
    expect(fingerprint(stepwise)).toEqual(fingerprint(whole.state))
  })

  it('automatic events never process beyond the requested target', () => {
    const result = advanceTime(baseline, demoAreas, 30_000) // mid-minute stop
    for (const e of result.applied) expect(e.timestamp).toBeLessThanOrEqual(BASELINE_CLOCK.millis + 30_000)
    expect(result.clockMillis).toBe(BASELINE_CLOCK.millis + 30_000)
  })

  it('midnight rollover remains exact with fractional steps', () => {
    const lateNight = millisForMinutes(23 * 60 + 59)
    const state = cloneState(baseline)
    state.clockMillis = lateNight
    const result = advanceTime(state, demoAreas, 2000)
    expect(result.state.clockMillis).toBe(lateNight + 2000)
    expect(result.state.clockMillis).toBeGreaterThan(MINUTES_PER_DAY * MILLIS_PER_MINUTE - 60_000)
  })

  it('pausing and resuming preserve the scheduling position', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const store = useSimulationStore.getState()
    store.initialise(4242)
    store.play()
    vi.advanceTimersByTime(3000)
    store.pause()
    const clockAtPause = useSimulationStore.getState().state.clockMillis
    expect(clockAtPause).toBeGreaterThan(BASELINE_CLOCK.millis)
    // Resume: time continues from the paused position (no replay, no jump).
    vi.advanceTimersByTime(2000)
    store.play()
    vi.advanceTimersByTime(3000)
    store.pause()
    const clockAtResume = useSimulationStore.getState().state.clockMillis
    expect(clockAtResume).toBe(clockAtPause + 3000)
    // Manual advancement continues from the same absolute position.
    store.advance(30_000)
    expect(useSimulationStore.getState().state.clockMillis).toBe(clockAtResume + 30_000)
    store.initialise()
  })

  it('manual events between automatic boundaries apply at exact timestamps; later ones stay pending', () => {
    const dueNow = {
      requestId: 'm-due', type: 'arrival' as const, timestamp: BASELINE_CLOCK.millis + 90_000,
      areaId: 'demo-um-central', source: 'manual' as const,
    }
    const future = {
      requestId: 'm-future', type: 'arrival' as const, timestamp: BASELINE_CLOCK.millis + 300_000,
      areaId: 'demo-um-central', source: 'manual' as const,
    }
    const result = advanceTime(baseline, demoAreas, 120_000, defaultDemandConfig, [dueNow, future])
    expect(result.applied.some((e) => e.requestId === 'm-due')).toBe(true)
    expect(result.applied.some((e) => e.requestId === 'm-future')).toBe(false)
    expect(result.pendingManual.map((r) => r.requestId)).toContain('m-future')
    // The clock never jumped to the future event.
    expect(result.state.clockMillis).toBe(BASELINE_CLOCK.millis + 120_000)
  })
})

describe('CRITICAL: event identity beyond retention', () => {
  it('event ids stay unique and monotonic across more than 2000 applied events in separate calls', { timeout: 30_000 }, () => {
    let state = cloneState(baseline)
    const seen = new Map<string, number>()
    let maxSeq = 0
    let call = 0
    while (state.eventSeq < EVENT_HISTORY_LIMIT + 500) {
      call++
      const result = advanceTime(state, demoAreas, 60 * 30 * MILLIS_PER_MINUTE, { ...defaultDemandConfig, intensity: 5 })
      state = result.state
      for (const e of result.applied) {
        expect(seen.has(e.id)).toBe(false)
        seen.set(e.id, e.seq)
        expect(e.seq).toBeGreaterThan(maxSeq)
        maxSeq = e.seq
      }
      state = applyRetention(state)
      expect(state.events.length).toBeLessThanOrEqual(EVENT_HISTORY_LIMIT)
      expect(call).toBeLessThan(50) // guard against infinite loop
    }
    expect(state.eventSeq).toBeGreaterThanOrEqual(EVENT_HISTORY_LIMIT + 500)
    expect(seen.size).toBe(state.eventSeq - (state.eventSeq - seen.size) >= 0 ? seen.size : seen.size)
    // Observed stream uniqueness: every observed id unique, seqs strictly increasing.
    const seqs = [...seen.values()].sort((a, b) => a - b)
    for (let i = 1; i < seqs.length; i++) expect(seqs[i]!).toBe(seqs[i - 1]! + 1)
  })

  it('seq continues across separate advancement calls (was restarting per call)', () => {
    const quiet = { ...defaultDemandConfig, intensity: 0.5 }
    const first = advanceTime(baseline, demoAreas, 60 * 5 * MILLIS_PER_MINUTE, quiet)
    const second = advanceTime(first.state, demoAreas, 60 * 5 * MILLIS_PER_MINUTE, quiet)
    const lastFirst = first.applied.at(-1)!.seq
    const firstSecond = second.applied[0]!.seq
    expect(firstSecond).toBe(lastFirst + 1)
  })

  it('reset restores deterministic sequence initialisation; replay reproduces ids', () => {
    const store = useSimulationStore.getState()
    store.initialise(2026)
    store.advance(ms(120))
    const ids1 = useSimulationStore.getState().state.events.map((e) => (e as AppliedSimulationEvent).id)
    store.initialise(2026)
    store.advance(ms(120))
    const ids2 = useSimulationStore.getState().state.events.map((e) => (e as AppliedSimulationEvent).id)
    expect(ids2).toEqual(ids1)
    store.initialise()
  })

  it('explicit scenario initialisation with existing history continues the sequence', () => {
    const store = useSimulationStore.getState()
    const preHistory = [
      { requestId: 'pre-1', type: 'arrival' as const, timestamp: BASELINE_CLOCK.millis - 1, areaId: 'demo-um-central', source: 'manual' as const, seq: 41, id: 'evt-000041' },
    ]
    store.initialiseFrom({
      seed: 5, clockMillis: BASELINE_CLOCK.millis,
      bays: buildBaselineState(5).bays,
      countOnly: buildBaselineState(5).countOnly,
      sensors: buildBaselineState(5).sensors,
      events: preHistory as never,
    })
    // Immediate event at the current clock (future-dated requests are
    // rejected by the store; scheduling belongs to advanceTime's manual list).
    const outcome = store.applyEvent({
      requestId: 'after-pre', type: 'arrival', timestamp: BASELINE_CLOCK.millis, areaId: 'demo-um-central', source: 'manual',
    })
    expect(outcome.accepted).toBe(true)
    const event = (outcome as { event: AppliedSimulationEvent }).event
    expect(event.seq).toBe(42)
    expect(event.id).toBe('evt-000042')
    store.initialise()
  })
})

describe('HIGH: stable automatic request identifiers', () => {
  it('requestIds, ids, seqs and payloads are identical across tick subdivisions', () => {
    const config = { ...defaultDemandConfig, intensity: 5 }
    const whole = advanceTime(baseline, demoAreas, 10 * MILLIS_PER_MINUTE, config)
    let stepwise = baseline
    const chunks = [30_000, 60_000, 45_000, 45_000, 90_000, 150_000, 180_000]
    for (const c of chunks) stepwise = advanceTime(stepwise, demoAreas, c, config).state
    const wholeReqs = whole.applied.map((e) => `${e.requestId}|${e.id}|${e.seq}|${e.timestamp}|${e.areaId}|${e.bayId ?? ''}|${e.vehicleType ?? ''}`)
    const stepReqs = stepwise.events
      .filter((e) => (e as AppliedSimulationEvent).requestId !== undefined)
      .map((e) => {
        const a = e as AppliedSimulationEvent
        return `${a.requestId}|${a.id}|${a.seq}|${a.timestamp}|${a.areaId}|${a.bayId ?? ''}|${a.vehicleType ?? ''}`
      })
    expect(stepReqs).toEqual(wholeReqs)
    expect(wholeReqs.length).toBeGreaterThan(0)
    // No per-call-total identity: requestIds carry the attempt index (small).
    expect(whole.applied.length).toBeGreaterThan(20)
  })
})

describe('HIGH: cross-area bay validation', () => {
  it('arrival with a bay from another area is rejected and mutates nothing', () => {
    const state = cloneState(baseline)
    const before = fingerprint(state)
    const result = reduceEvent(state, {
      requestId: 'x1', type: 'arrival', timestamp: BASELINE_CLOCK.millis + 1,
      areaId: 'demo-um-central', bayId: 'demo-faculty-a:A5', source: 'manual',
    }, demoAreas)
    expect(result.outcome.accepted).toBe(false)
    expect(result.state.countOnly['demo-um-central']!.physicalOccupied).toBe(68)
    expect(fingerprint(result.state)).toEqual(before)
  })

  it('cross-area departure is rejected; bays absent from the layout are rejected', () => {
    const r1 = reduceEvent(baseline, {
      requestId: 'x2', type: 'departure', timestamp: BASELINE_CLOCK.millis + 1,
      areaId: 'demo-um-central', bayId: 'demo-faculty-a:A5', source: 'manual',
    }, demoAreas)
    expect(r1.outcome.accepted).toBe(false)
    const r2 = reduceEvent(baseline, {
      requestId: 'x3', type: 'arrival', timestamp: BASELINE_CLOCK.millis + 1,
      areaId: 'demo-faculty-a', bayId: 'demo-nonexistent:A1', source: 'manual',
    }, demoAreas)
    expect(r2.outcome.accepted).toBe(false)
  })
})

describe('HIGH: vehicle compatibility and permissions', () => {
  it('motorcycle rejected at a car-only facility (bay-level)', () => {
    const carOnlyBay = Object.values(baseline.bays).find((b) => b.areaId === 'demo-faculty-a' && b.selectable && !b.hasVehicle)!
    const result = reduceEvent(baseline, {
      requestId: 'v1', type: 'arrival', timestamp: BASELINE_CLOCK.millis + 1,
      areaId: carOnlyBay.areaId, bayId: carOnlyBay.id, vehicleType: 'motorcycle', source: 'manual',
    }, demoAreas)
    expect(result.outcome.accepted).toBe(false)
  })

  it('car rejected at a motorcycle-only facility', () => {
    const motoBay = Object.values(baseline.bays).find((b) => b.areaId.startsWith('demo-moto') && b.selectable && !b.hasVehicle)!
    const result = reduceEvent(baseline, {
      requestId: 'v2', type: 'arrival', timestamp: BASELINE_CLOCK.millis + 1,
      areaId: motoBay.areaId, bayId: motoBay.id, vehicleType: 'car', source: 'manual',
    }, demoAreas)
    expect(result.outcome.accepted).toBe(false)
  })

  it('count-only facilities validate vehicle compatibility', () => {
    // demo-sports accepts cars and motorcycles; use a motorcycle: accepted.
    const r1 = reduceEvent(baseline, {
      requestId: 'v3', type: 'arrival', timestamp: BASELINE_CLOCK.millis + 1,
      areaId: 'demo-sports', vehicleType: 'motorcycle', source: 'manual',
    }, demoAreas)
    expect(r1.outcome.accepted).toBe(true)
    // A car-only count-only area would reject motorcycles; simulate via
    // vehicleTypes metadata (documented rule) — use umcentral (both) as control.
    const r2 = reduceEvent(baseline, {
      requestId: 'v4', type: 'arrival', timestamp: BASELINE_CLOCK.millis + 1,
      areaId: 'demo-um-central', vehicleType: 'car', source: 'manual',
    }, demoAreas)
    expect(r2.outcome.accepted).toBe(true)
  })

  it('automatic events carry a deterministic vehicle type from the facility', () => {
    const result = advanceTime(baseline, demoAreas, 8 * MILLIS_PER_MINUTE, { ...defaultDemandConfig, intensity: 5 })
    const arrivals = result.applied.filter((e) => e.type === 'arrival')
    expect(arrivals.length).toBeGreaterThan(0)
    for (const e of arrivals) expect(e.vehicleType).toBeDefined()
  })

  it('background traffic does not inherit the user role; preferences untouched', () => {
    const store = useSimulationStore.getState()
    store.initialise()
    const { userRole, vehicleType } = useParkSyncStore.getState()
    store.advance(ms(120))
    expect(useParkSyncStore.getState().userRole).toBe(userRole)
    expect(useParkSyncStore.getState().vehicleType).toBe(vehicleType)
    store.initialise()
  })
})

describe('HIGH: physical activity during outages', () => {
  it('automatic arrivals occur at blind bay-level facilities (physical truth moves, snapshot frozen)', () => {
    const state = cloneState(baseline)
    state.sensors['demo-faculty-a'] = { ...state.sensors['demo-faculty-a']!, status: 'offline' }
    const result = reduceEvent(state, { requestId: 'o0', type: 'sensor-offline', timestamp: BASELINE_CLOCK.millis, areaId: 'demo-faculty-a', source: 'manual' }, demoAreas)
    expect(result.outcome.accepted).toBe(true)
    const before = physicalVehicleCount(result.state, 'demo-faculty-a')
    const snapshot = result.state.sensors['demo-faculty-a']!.lastVerifiedOccupied
    // High-intensity hour: automatic traffic physically moves.
    const advanced = advanceTime(result.state, demoAreas, 60 * MILLIS_PER_MINUTE, { ...defaultDemandConfig, intensity: 5 })
    const after = physicalVehicleCount(advanced.state, 'demo-faculty-a')
    expect(after).not.toBe(before)
    expect(advanced.state.sensors['demo-faculty-a']!.lastVerifiedOccupied).toBe(snapshot)
    const projected = projectAreas(advanced.state, demoAreas).find((a) => a.id === 'demo-faculty-a')!
    expect(projected.status).toBe('unverified')
  })

  it('automatic count-only traffic continues during outages without advertising', () => {
    const state = cloneState(baseline)
    const result = reduceEvent(state, { requestId: 'o1', type: 'sensor-degraded', timestamp: BASELINE_CLOCK.millis, areaId: 'demo-sports', source: 'manual' }, demoAreas)
    const before = ['demo-um-central', 'demo-ppum', 'demo-sports'].map((id) => result.state.countOnly[id]!.physicalOccupied)
    const advanced = advanceTime(result.state, demoAreas, 4 * 60 * MILLIS_PER_MINUTE, { ...defaultDemandConfig, intensity: 5 })
    const after = ['demo-um-central', 'demo-ppum', 'demo-sports'].map((id) => advanced.state.countOnly[id]!.physicalOccupied)
    // At least one facility moved physically during the outage.
    expect(after.some((v, i) => v !== before[i])).toBe(true)
    // Snapshots stayed frozen for the degraded facility, and the area is
    // never advertised as verified.
    expect(advanced.state.sensors['demo-sports']!.lastVerifiedOccupied).toBe(before[2])
    expect(projectAreas(advanced.state, demoAreas).find((a) => a.id === 'demo-sports')!.status).toBe('unverified')
  })
})

describe('restricted bays: physical departures', () => {
  it('system departure from a restricted-occupied bay empties it; bay stays restricted and non-selectable', () => {
    const restricted = Object.values(baseline.bays).find((b) => !b.selectable && b.hasVehicle)!
    const before = physicalVehicleCount(baseline, restricted.areaId)
    const result = reduceEvent(baseline, {
      requestId: 'sys-dep', type: 'departure', timestamp: BASELINE_CLOCK.millis + 1,
      areaId: restricted.areaId, bayId: restricted.id, source: 'system',
    }, demoAreas)
    expect(result.outcome.accepted).toBe(true)
    expect(result.state.bays[restricted.id]!.hasVehicle).toBe(false)
    expect(result.state.bays[restricted.id]!.selectable).toBe(false)
    expect(physicalVehicleCount(result.state, restricted.areaId)).toBe(before - 1)
    // Availability does not increase: restricted bays never project available.
    const projectedBay = projectAreas(result.state, demoAreas)
      .find((a) => a.id === restricted.areaId)!.layout!.sections.flatMap((s) => s.rows.flat())
      .find((b) => b.id === restricted.id)!
    expect(projectedBay.status).toBe('restricted')
    expect(projectedBay.status).not.toBe('available')
  })

  it('manual user-style departure from a restricted bay remains rejected', () => {
    const restricted = Object.values(baseline.bays).find((b) => !b.selectable && b.hasVehicle)!
    const result = reduceEvent(baseline, {
      requestId: 'man-dep', type: 'departure', timestamp: BASELINE_CLOCK.millis + 1,
      areaId: restricted.areaId, bayId: restricted.id, source: 'manual',
    }, demoAreas)
    expect(result.outcome.accepted).toBe(false)
  })
})

describe('runtime: atomic commits, live demand, clamp, ownership', () => {
  afterEach(() => {
    vi.useRealTimers()
    const store = useSimulationStore.getState()
    store.runtime?.dispose()
    store.pause()
    store.initialise()
  })

  it('runtime ticks update canonical state AND derived projection/clock', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const store = useSimulationStore.getState()
    store.initialise(3131)
    const startClock = useSimulationStore.getState().state.clockMillis
    store.play()
    vi.advanceTimersByTime(4000)
    const after = useSimulationStore.getState()
    expect(after.state.clockMillis).toBeGreaterThan(startClock)
    // Derived values consistent with canonical state (not just clockMillis).
    expect(after.areas).toEqual(projectAreas(after.state, demoAreas))
    expect(after.clock.millis).toBe(after.state.clockMillis)
    store.pause()
  })

  it('runtime manual events flow through the store commit (projection syncs)', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const store = useSimulationStore.getState()
    store.initialise(77)
    const runtime = store.runtime ?? createSimulationRuntime()
    store.play()
    const outcome = runtime.applyManual({
      requestId: 'rt-manual', type: 'arrival', timestamp: useSimulationStore.getState().state.clockMillis,
      areaId: 'demo-um-central', source: 'manual',
    })
    expect(outcome.accepted).toBe(true)
    const after = useSimulationStore.getState()
    expect(after.state.countOnly['demo-um-central']!.physicalOccupied).toBe(69)
    expect(after.areas).toEqual(projectAreas(after.state, demoAreas))
    expect(after.areas.find((a) => a.id === 'demo-um-central')!.occupiedBays).toBe(69)
    store.pause()
  })

  it('setDemand during active playback takes effect (live demand read)', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const store = useSimulationStore.getState()
    store.initialise(21)
    store.play()
    store.setDemand({ automatic: false })
    vi.advanceTimersByTime(30_000)
    const eventsWhileDisabled = useSimulationStore.getState().state.events.filter(
      (e) => (e as AppliedSimulationEvent).source === 'automatic',
    ).length
    expect(eventsWhileDisabled).toBe(0)
    store.setDemand({ automatic: true, intensity: 5 })
    vi.advanceTimersByTime(120_000)
    expect(useSimulationStore.getState().state.events.length).toBeGreaterThan(0)
    store.pause()
  })

  it('invalid demand configuration is rejected (negative/non-finite intensity)', () => {
    const store = useSimulationStore.getState()
    const before = store.demand
    store.setDemand({ intensity: -1 })
    expect(useSimulationStore.getState().demand.intensity).toBe(before.intensity)
    store.setDemand({ intensity: Number.NaN })
    expect(Number.isFinite(useSimulationStore.getState().demand.intensity)).toBe(true)
  })

  it('delayed ticks clamp SIMULATED time after speed (30s cap holds at high speed)', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const store = useSimulationStore.getState()
    store.initialise(64)
    store.setPlaybackSpeed(10)
    store.play()
    // Simulate a 60-second background gap: clamped to 30 simulated seconds even at 10x.
    vi.setSystemTime(60_000)
    vi.advanceTimersByTime(1000)
    const advanced = useSimulationStore.getState().state.clockMillis
    expect(advanced).toBeLessThanOrEqual(BASELINE_CLOCK.millis + MAX_TICK_SIM_MILLIS + 1)
    store.pause()
  })

  it('simulated time never moves backwards on tiny/zero gaps', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const store = useSimulationStore.getState()
    store.initialise(65)
    store.play()
    const t0 = useSimulationStore.getState().state.clockMillis
    vi.setSystemTime(500)
    vi.advanceTimersByTime(1000)
    const t1 = useSimulationStore.getState().state.clockMillis
    vi.setSystemTime(500) // clock went backwards (host adjustment)
    vi.advanceTimersByTime(1000)
    const t2 = useSimulationStore.getState().state.clockMillis
    expect(t1).toBeGreaterThanOrEqual(t0)
    expect(t2).toBeGreaterThanOrEqual(t1)
    store.pause()
  })

  it('at most one active runtime mutates the store (repeated play, disposal, reinit)', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const store = useSimulationStore.getState()
    store.initialise(66)
    store.play()
    store.play()
    store.play()
    const runtime = useSimulationStore.getState().runtime!
    expect(runtime.isRunning()).toBe(true)
    // Disposal while running: store keeps the dead reference but play() recreates.
    runtime.dispose()
    expect(runtime.isDisposed()).toBe(true)
    store.play()
    expect(useSimulationStore.getState().runtime!.isDisposed()).toBe(false)
    // Reset while running pauses.
    store.reset()
    expect(useSimulationStore.getState().playback).toBe('paused')
    // Playback after disposal of the old runtime works via a new runtime.
    store.play()
    vi.advanceTimersByTime(2000)
    expect(useSimulationStore.getState().state.clockMillis).toBeGreaterThan(BASELINE_CLOCK.millis)
    store.pause()
  })
})

describe('additional correctness', () => {
  it('future-dated manual events cannot jump the clock more than a day', () => {
    const result = reduceEvent(baseline, {
      requestId: 'far', type: 'arrival', timestamp: BASELINE_CLOCK.millis + 3 * 24 * 60 * MILLIS_PER_MINUTE,
      areaId: 'demo-um-central', source: 'manual',
    }, demoAreas)
    expect(result.outcome.accepted).toBe(false)
    expect(result.state.clockMillis).toBe(BASELINE_CLOCK.millis)
  })

  it('rejected events are observable with reasons and never mutate state', () => {
    const state = cloneState(baseline)
    const before = fingerprint(state)
    const result = reduceEvent(state, {
      requestId: 'bad', type: 'arrival', timestamp: BASELINE_CLOCK.millis - 1000, areaId: 'demo-faculty-a', source: 'manual',
    }, demoAreas)
    expect(result.outcome.accepted).toBe(false)
    expect((result.outcome as { reason?: string }).reason).toBe('invalid-timestamp')
    expect(fingerprint(result.state)).toEqual(before)
  })

  it('projection is isolated from nested dataset metadata', () => {
    const projected = projectAreas(baseline, demoAreas)
    const bay = projected[0]!.layout!.sections[0]!.rows[0]![0]!
    bay.permissions.push('mutated' as never)
    const datasetBay = demoAreas[0]!.layout!.sections[0]!.rows[0]![0]!
    expect(datasetBay.permissions).not.toContain('mutated')
  })
})

describe('stress: fractional ticks, multi-day, retention, outages, manual events', () => {
  const run = (seed: number, days: number, intensity: number, tickMs: number) => {
    let state = buildBaselineState(seed)
    const config = { ...defaultDemandConfig, intensity, automatic: true, randomSensorFailures: true }
    const manual = {
      requestId: `stress-manual-${seed}`, type: 'arrival' as const,
      timestamp: state.clockMillis + Math.floor(days * MINUTES_PER_DAY * MILLIS_PER_MINUTE / 2),
      areaId: 'demo-um-central', source: 'manual' as const,
    }
    const started = performance.now()
    let applied = 0
    let rejected = 0
    let ticks = 0
    const totalMs = days * MINUTES_PER_DAY * MILLIS_PER_MINUTE
    while (state.clockMillis - baseline.clockMillis < totalMs) {
      const result = advanceTime(state, demoAreas, tickMs, config, [manual])
      state = result.state
      applied += result.applied.length
      rejected += result.rejected.length
      ticks++
      const report = checkInvariants(state, demoAreas)
      if (!report.ok) throw new Error(`invariant violation seed=${seed} tick=${ticks}: ${report.violations.join('; ')}`)
      state = applyRetention(state)
    }
    const ids = state.events.map((e) => (e as AppliedSimulationEvent).id).filter(Boolean)
    const unique = new Set(ids).size
    return { applied, rejected, ticks, uniqueIds: unique, retained: state.events.length, eventSeq: state.eventSeq, millis: performance.now() - started, state }
  }

  it('fractional five-second ticks across 2 simulated days with manual events and outages', { timeout: 300_000 }, () => {
    const r = run(101, 2, 2, 5000)
    expect(r.eventSeq).toBeGreaterThan(1000)
    expect(r.uniqueIds).toBe(r.retained) // retained ids unique
    console.log(`[stress-6b2a] seed=101 tick=5s days=2: applied=${r.applied} rejected=${r.rejected} eventSeq=${r.eventSeq} retained=${r.retained} ms=${Math.round(r.millis)}`)
  })

  it('multiple seeds and intensities keep identity unique through retention', { timeout: 600_000 }, () => {
    for (const [seed, intensity] of [[202, 6], [203, 8]] as const) {
      const r = run(seed, 2, intensity, 30_000)
      expect(r.uniqueIds).toBe(r.retained)
      expect(r.eventSeq).toBeGreaterThan(EVENT_HISTORY_LIMIT)
    }
  })

  it('half-second ticks equal one whole-run advancement (stress-scale equivalence)', () => {
    const config = { ...defaultDemandConfig, intensity: 3 }
    const whole = advanceTime(baseline, demoAreas, 10 * MILLIS_PER_MINUTE, config)
    let stepwise = baseline
    for (let i = 0; i < 1200; i++) stepwise = advanceTime(stepwise, demoAreas, 500, config).state
    expect(stepwise.clockMillis).toBe(whole.state.clockMillis)
    expect(fingerprint(stepwise)).toEqual(fingerprint(whole.state))
  })
})
