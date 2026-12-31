/**
 * Runtime adapter: drives the pure engine with real timers. At most one
 * active runtime exists per simulation instance (the store owns it); every
 * timer is tracked and released on pause/reset/dispose. No timer is created
 * at module import time.
 *
 * Tick policy (documented): the runtime ticks every `tickMillis` of *real*
 * time. Each tick measures the real elapsed gap and converts it to simulated
 * time via playback speed, clamping the SIMULATED advancement to 30 seconds
 * per tick (after speed multiplication) — so a high playback speed cannot
 * bypass the delayed-tick limit, background throttling cannot burst minutes
 * of events, simulated time never moves backwards (gaps are floored at zero),
 * and no event is silently skipped (simulated time is continuous; the pure
 * scheduler makes outcomes independent of tick subdivision).
 *
 * Every accepted change flows through the store's authoritative commit
 * (`applyEvent` / `advance`), which updates canonical state, the derived
 * ParkingArea[] projection and the clock atomically. The runtime never
 * writes store state directly. Demand configuration is read live from the
 * store at each tick, so setDemand() takes effect at the next boundary.
 */
import { useSimulationStore } from './useSimulationStore'
import type { SimulationEventOutcome, SimulationEventRequest } from './events'

export interface RuntimeOptions {
  /** Real milliseconds between runtime ticks (default 1000). */
  readonly tickMillis?: number
  /** Injectable timer functions for automated testing. */
  readonly timers?: RuntimeTimers
}

export interface RuntimeTimers {
  setTimeout(fn: () => void, millis: number): unknown
  clearTimeout(handle: unknown): void
  now(): number
}

const defaultTimers: RuntimeTimers = {
  setTimeout: (fn, millis) => setTimeout(fn, millis),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  now: () => Date.now(),
}

/** Maximum simulated milliseconds one tick may advance (after speed). */
export const MAX_TICK_SIM_MILLIS = 30_000

export interface SimulationRuntime {
  /** Start (or resume) automatic advancement. Idempotent while running. */
  start(): void
  pause(): void
  /** True while the runtime ticks. */
  isRunning(): boolean
  /** True after dispose(); a disposed runtime can never restart. */
  isDisposed(): boolean
  /**
   * Apply one manual event through the store's event-processing operation
   * (the same pathway as ordinary manual events). Rejected events are
   * observable through the returned outcome. Future-dated requests are
   * rejected; schedule them through the scheduler's manual list instead.
   */
  applyManual(request: SimulationEventRequest): SimulationEventOutcome
  /** Release every timer. The runtime cannot be restarted after disposal. */
  dispose(): void
}

export function createSimulationRuntime(options: RuntimeOptions = {}): SimulationRuntime {
  const tickMillis = Math.max(10, options.tickMillis ?? 1000)
  const timers = options.timers ?? defaultTimers

  let handle: unknown = null
  let running = false
  let disposed = false
  let lastRealMillis = 0

  const tick = () => {
    handle = null
    if (!running || disposed) return
    const store = useSimulationStore.getState()
    const now = timers.now()
    const realGap = Math.max(0, now - lastRealMillis)
    lastRealMillis = now
    if (realGap > 0) {
      // Clamp the SIMULATED advancement (after speed multiplication), so
      // high playback speeds cannot bypass the delayed-tick limit.
      const simMillis = Math.min(Math.round(realGap * store.playbackSpeed), MAX_TICK_SIM_MILLIS)
      if (simMillis > 0) {
        // The store's advance() is the authoritative commit: state,
        // projection and clock update atomically; demand is read live from
        // the store at this scheduling boundary.
        store.advance(simMillis)
      }
    }
    schedule()
  }

  const schedule = () => {
    if (!running || disposed || handle !== null) return
    handle = timers.setTimeout(tick, tickMillis)
  }

  const runtime: SimulationRuntime = {
    start() {
      if (disposed || running) return
      running = true
      lastRealMillis = timers.now()
      schedule()
      // Keep the store playback flag consistent with direct starts (audit
      // 6B.3 B): exactly one runtime authority, no competing flags.
      if (useSimulationStore.getState().runtime === runtime) {
        useSimulationStore.setState({ playback: 'running' })
      }
    },
    pause() {
      running = false
      if (handle !== null) {
        timers.clearTimeout(handle)
        handle = null
      }
      if (useSimulationStore.getState().runtime === runtime) {
        useSimulationStore.setState({ playback: 'paused' })
      }
    },
    isRunning: () => running,
    isDisposed: () => disposed,
    applyManual(request: SimulationEventRequest): SimulationEventOutcome {
      // Same store operation as ordinary manual events: one commit pathway.
      return useSimulationStore.getState().applyEvent(request)
    },
    dispose() {
      disposed = true
      running = false
      if (handle !== null) {
        timers.clearTimeout(handle)
        handle = null
      }
      // Unregister: the store must not keep a dead runtime as its authority,
      // and its playback flag must reflect that nothing is ticking.
      if (useSimulationStore.getState().runtime === runtime) {
        useSimulationStore.setState({ runtime: null, playback: 'paused' })
      }
    },
  }

  // Single-ownership registration (audit F2): creating a runtime supersedes
  // any previous one — the old runtime is paused and disposed so two timer
  // chains can never advance the same store.
  const previous = useSimulationStore.getState().runtime
  if (previous && previous !== runtime) {
    previous.pause()
    previous.dispose()
  }
  useSimulationStore.setState({ runtime })
  return runtime
}
