/**
 * Zustand adapter for the simulation. Holds only simulated occupancy, sensor
 * state, the simulation clock and the event history. Playback controls stay in
 * useParkSyncStore, the Director playhead in useShowcaseStore, user
 * preferences in useParkSyncStore's persisted slice. Nothing here is
 * persisted to localStorage. The scheduler that mutates this store arrives in
 * Part 6B.2; today it initialises, resets and exposes selectors.
 */
import { create } from 'zustand'
import { demoAreas } from '../data/demo/areas'
import { buildBaselineState, cloneInit, createInitFromBaseline } from './initialise'
import { DEFAULT_SEED, createSeededRandom } from './random'
import { projectAreas, projectClock } from './selectors'
import { advanceTime, applyRetention, defaultDemandConfig } from './scheduler'
import { reduceEvent } from './reducer'
import { createSimulationRuntime } from './runtime'
import type { SimulationRuntime } from './runtime'
import type { DemandConfig } from './demand'
import type { SimulationEventOutcome, SimulationEventRequest } from './events'
import type { ParkingArea } from '../types/parkingView'
import type { SimulationClock } from './clock'
import type { SimulationInit, SimulationState } from './types'

interface SimulationStore {
  /** The immutable demo dataset the projection starts from. */
  readonly sourceAreas: ParkingArea[]
  state: SimulationState
  /** Derived projection for consumers; recomputed atomically on state change. */
  areas: ParkingArea[]
  clock: SimulationClock
  /** Playback: the simulation is paused by default and never auto-starts. */
  playback: 'paused' | 'running'
  /** Multiplier on simulated time per real tick (1 = real time). */
  playbackSpeed: number
  /** Demand configuration for automatic activity. */
  demand: DemandConfig
  /** Runtime scheduler instance, created lazily on first start. */
  runtime: SimulationRuntime | null

  /** Initialise (or re-initialise) from the approved baseline with a seed. */
  initialise: (seed?: number) => void
  /** Initialise from an explicit scenario input (future Director scenarios). */
  initialiseFrom: (init: SimulationInit) => void
  /** Reset to the approved baseline; never touches user preferences. */
  reset: () => void
  /** Draw the next deterministic random float, persisting generator state. */
  nextRandom: () => number
  /** Apply one manual event through the shared reducer. */
  applyEvent: (request: SimulationEventRequest) => SimulationEventOutcome
  /** Advance simulated time by an arbitrary amount of milliseconds without real timers. */
  advance: (milliseconds: number) => void
  /** Start automatic playback (idempotent while running). */
  play: () => void
  /** Pause automatic playback. */
  pause: () => void
  /** Change the playback speed multiplier. */
  setPlaybackSpeed: (speed: number) => void
  /** Configure automatic activity (intensity, on/off, sensor failures). */
  setDemand: (change: Partial<DemandConfig>) => void
  /** Manually trigger a sensor outage. */
  failSensor: (areaId: string, type?: 'sensor-offline' | 'sensor-degraded') => void
  /** Reconnect a sensor (claims nothing until a valid reading). */
  recoverSensor: (areaId: string) => void
  /** Apply a valid sensor reading that reconciles knowledge with truth. */
  confirmSensorReading: (areaId: string) => void
}

const sourceAreas: ParkingArea[] = demoAreas

/**
 * Build the mutable state from an init input. The input is deep-copied first,
 * so the caller can never share mutable objects with the store. Documented
 * `outages` semantics are applied: each listed area's sensor becomes degraded
 * at `sinceMillis`, freezing its last verified snapshot at that time.
 */
function stateFromInit(init: SimulationInit): SimulationState {
  const owned = cloneInit(init)
  for (const outage of owned.outages ?? []) {
    const sensor = owned.sensors[outage.areaId]
    if (!sensor) continue
    owned.sensors[outage.areaId] = {
      ...sensor,
      status: 'degraded',
      lastVerifiedMillis: Math.min(sensor.lastVerifiedMillis, outage.sinceMillis),
    }
  }
  if (owned.outages?.length) {
    // Sensors blind since their outage keep only knowledge up to that moment.
    for (const bay of Object.values(owned.bays)) {
      const outage = owned.outages.find((o) => o.areaId === bay.areaId)
      if (outage) bay.hasKnownVehicle = false
    }
    for (const facility of Object.values(owned.countOnly)) {
      if (owned.outages.some((o) => o.areaId === facility.areaId)) facility.verified = false
    }
  }
  return {
    clockMillis: owned.clockMillis,
    seed: owned.seed,
    randomState: owned.seed >>> 0,
    // Sequence continues from any supplied history so ids stay unique:
    // take the highest seq seen, not the record count.
    eventSeq: owned.events?.reduce((max, e) => Math.max(max, (e as { seq?: number }).seq ?? 0), 0) ?? 0,
    bays: owned.bays,
    countOnly: owned.countOnly,
    sensors: owned.sensors,
    events: owned.events ?? [],
    initialised: true,
  }
}

export const useSimulationStore = create<SimulationStore>()((set, get) => {
  /** Commit a new canonical state and its derived projection atomically. */
  const commit = (state: SimulationState) => {
    const withRetention = applyRetention(state)
    set({
      state: withRetention,
      areas: projectAreas(withRetention, get().sourceAreas),
      clock: projectClock(withRetention),
    })
  }

  const applyInit = (init: SimulationInit) => {
    const state = stateFromInit(init)
    set({
      state,
      areas: projectAreas(state, get().sourceAreas),
      clock: projectClock(state),
      playback: 'paused',
    })
    // Reset/reinitialise fully stops the runtime: pause, dispose and
    // unregister, so no pending timer survives and no tick can mutate the
    // fresh baseline. Resuming creates exactly one new timer chain.
    const runtime = get().runtime
    if (runtime) {
      runtime.pause()
      runtime.dispose()
      set({ runtime: null })
    }
  }

  return {
    sourceAreas,
    state: buildBaselineState(),
    areas: [],
    clock: projectClock(buildBaselineState()),
    playback: 'paused',
    playbackSpeed: 1,
    demand: defaultDemandConfig,
    runtime: null,

    initialise: (seed: number = DEFAULT_SEED) => {
      applyInit({ ...createInitFromBaseline(seed), seed })
    },

    initialiseFrom: (init: SimulationInit) => applyInit(init),

    reset: () => {
      get().initialise(get().state.seed)
    },

    nextRandom: () => {
      const random = createSeededRandom(get().state.randomState)
      const value = random.next()
      set((s) => ({ state: { ...s.state, randomState: random.state() } }))
      return value
    },

    applyEvent: (request) => {
      // Immediate-events-only policy: store/runtime operations apply events
      // AT the current clock. Future-dated requests are rejected — schedule
      // them through advanceTime()'s manual list so the scheduler applies
      // them exactly when simulated time reaches their timestamp, without
      // skipping the automatic activity in between.
      if (request.timestamp > get().state.clockMillis) {
        return {
          requestId: request.requestId,
          accepted: false as const,
          reason: 'invalid-timestamp' as const,
          detail: `future-dated request (${request.timestamp} > clock ${get().state.clockMillis}); schedule via advanceTime manual list`,
        }
      }
      const result = reduceEvent(get().state, request, get().sourceAreas)
      if (result.outcome.accepted) commit(result.state)
      return result.outcome
    },

    advance: (milliseconds) => {
      const { state, demand, sourceAreas } = get()
      const result = advanceTime(state, sourceAreas, milliseconds, demand)
      commit(result.state)
    },

    play: () => {
      // Authoritative guard is the runtime's own running state, not the
      // store flag: an externally disposed runtime (stale 'running' flag)
      // must be recreated, and repeated play() while running is a no-op
      // that does not reset the tick position.
      const existing = get().runtime
      if (existing && existing.isRunning() && !existing.isDisposed()) return
      const runtime = existing && !existing.isDisposed() ? existing : createSimulationRuntime()
      set({ playback: 'running', runtime })
      runtime.start()
    },

    pause: () => {
      set({ playback: 'paused' })
      get().runtime?.pause()
    },

    setPlaybackSpeed: (speed) => {
      if (!Number.isFinite(speed) || speed <= 0) return
      set({ playbackSpeed: speed })
    },

    setDemand: (change) => {
      // Validate configuration: intensity must be finite and non-negative.
      if (change.intensity !== undefined && (!Number.isFinite(change.intensity) || change.intensity < 0)) return
      set((s) => ({ demand: { ...s.demand, ...change } }))
    },

    failSensor: (areaId, type = 'sensor-degraded') => {
      const outcome = get().applyEvent({ requestId: `manual-${type}-${areaId}-${get().state.clockMillis}`, type, timestamp: get().state.clockMillis, areaId, source: 'manual' })
      if (!outcome.accepted) throw new Error(`failSensor rejected: ${outcome.detail}`)
    },

    recoverSensor: (areaId) => {
      const outcome = get().applyEvent({ requestId: `manual-recover-${areaId}-${get().state.clockMillis}`, type: 'sensor-recovered', timestamp: get().state.clockMillis, areaId, source: 'manual' })
      if (!outcome.accepted) throw new Error(`recoverSensor rejected: ${outcome.detail}`)
    },

    confirmSensorReading: (areaId) => {
      const outcome = get().applyEvent({ requestId: `manual-reading-${areaId}-${get().state.clockMillis}`, type: 'sensor-reading', timestamp: get().state.clockMillis, areaId, source: 'manual' })
      if (!outcome.accepted) throw new Error(`confirmSensorReading rejected: ${outcome.detail}`)
    },
  }
})

/** Initialise once at module load so the store always has a valid baseline. */
useSimulationStore.getState().initialise()

/** Convenience re-export for tests that need an isolated deep copy. */
export { buildBaselineState, cloneInit, createInitFromBaseline } from './initialise'
