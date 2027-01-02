/**
 * Deterministic scenario controller (Part 6B.4): compiles the approved
 * Director scenarios into valid simulation inputs and drives the canonical
 * simulation engine from the presentation playhead.
 *
 * Architecture:
 * - The presentation playhead (useShowcaseStore.time, seconds into the
 *   scenario) maps to simulated campus time through the scenario's clock
 *   keyframe: presentation second 0 = scenario.clock minutes after midnight,
 *   and one presentation second equals one campus second thereafter. Seeking
 *   backward rebuilds from the scenario's deterministic initial state with the
 *   scenario seed, replaying only events due by the target position.
 * - Each scene's scripted AreaChange is compiled into arrival/departure
 *   event batches: a target `occupied` count becomes the matching number of
 *   arrivals or departures on valid bays; `share` targets scale the baseline;
 *   'full' fills every selectable bay; 'unverified' becomes a sensor-offline
 *   event. Count-only facilities use aggregate events (no invented bays).
 * - The controller keeps a time-stamped record of applied commands for
 *   replay; cosmetic camera/overlay settings stay in the presentation store.
 *
 * Ownership: while a scenario runs, the ordinary autonomous runtime is
 * paused (the store guarantees a single active scheduler). Leaving Director
 * Mode leaves the canonical state paused at the scenario position.
 */
import type { ParkingArea } from '../types/parkingView'
import { demoAreas } from '../data/demo/areas'
import { MILLIS_PER_MINUTE } from './clock'
import { reduceEvent } from './reducer'
import { advanceTime, applyRetention } from './scheduler'
import { occupiedCountForArea, projectAreas } from './selectors'
import { buildBaselineState } from './initialise'
import { defaultDemandConfig } from './demand'
import type { AppliedSimulationEvent, SimulationEventRequest } from './events'
import type { SimulationState } from './types'
import type { Scenario } from '../showcase/types'

export interface ScenarioDefinition {
  /** Stable scenario id (mirrors the presentation ScenarioId). */
  readonly id: string
  /** Deterministic seed for automatic traffic within the scenario. */
  readonly seed: number
  /** Presentation duration in seconds. */
  readonly seconds: number
  /** Campus time at presentation second 0, minutes after midnight. */
  readonly clockMinutes: number
  /** Demand configuration for automatic traffic during the scenario. */
  readonly demand: { intensity: number; automatic: boolean }
}

/** Compile a presentation scenario into its deterministic engine definition. */
export function scenarioDefinition(scenario: Scenario): ScenarioDefinition {
  return {
    id: scenario.id,
    seed: 1000 + scenario.number * 77,
    seconds: scenario.seconds,
    clockMinutes: scenario.clock,
    // The scenario's traffic figure stays a decorative density setting
    // (animated vehicles, Phase 8) and is carried as the demand intensity.
    // Automatic parking activity during replay is decided per scenario in
    // replayScenarioTo: scripted scenarios (with scene changes) run their
    // compiled events only, free-running scenarios also generate automatic
    // traffic at this intensity.
    demand: { intensity: Math.max(0.2, scenario.traffic), automatic: true },
  }
}

/** Campus millis at a given presentation second. */
export const campusMillisAt = (def: ScenarioDefinition, seconds: number): number =>
  def.clockMinutes * MILLIS_PER_MINUTE + Math.round(seconds * 1000)

/** Presentation second for a campus millis value (inverse mapping). */
export const presentationSecondsAt = (def: ScenarioDefinition, millis: number): number =>
  (millis - def.clockMinutes * MILLIS_PER_MINUTE) / 1000

/** All scripted simulation inputs of a scenario, compiled in presentation order.
 * Occupancy targets are tracked per area across scenes, so later scenes
 * compile from the position earlier scenes reached (valid arrival/departure
 * batches, never arbitrary bay statuses). Manual Director events and scripted
 * targets are merged chronologically: each scripted delta is computed from
 * the state actually reached at that point (baseline + earlier scripted
 * events + earlier-dated manual events), so future manual events never
 * shift the starting occupancy of earlier scenes. */
export function compileScenario(
  scenario: Scenario,
  areas: ParkingArea[],
  manualEvents: SimulationEventRequest[] = [],
): { at: number; requests: SimulationEventRequest[]; sensorRequests: SimulationEventRequest[]; manual: SimulationEventRequest[] }[] {
  const def = scenarioDefinition(scenario)
  type Entry = { at: number; requests: SimulationEventRequest[]; sensorRequests: SimulationEventRequest[]; manual: SimulationEventRequest[] }
  const compiled: Entry[] = []
  let seqBase = 0
  // Chronological stream of manual events, ordered by timestamp then issue
  // order (their deterministic sequence ids preserve the real command order).
  const sortedManual = [...manualEvents].sort(
    (a, b) => a.timestamp - b.timestamp || (a.requestId < b.requestId ? -1 : 1),
  )
  let manualIndex = 0
  // Occupancy each area has reached through all events applied so far.
  // Zone-level truth: the area's occupiedBays (including restricted and
  // unverified bays), matching how the projection derives availability.
  const occupied = new Map<string, number>()
  const initial = buildBaselineFor(scenario)
  for (const area of areas) {
    occupied.set(area.id, area.layout ? occupiedCountForArea(initial, area.id, area) : (initial.countOnly[area.id]?.physicalOccupied ?? area.occupiedBays))
  }
  let cursor = initial

  /** Insert one compiled entry keeping the timeline ordered by `at`. */
  const push = (entry: Entry) => {
    let i = compiled.length - 1
    while (i >= 0 && compiled[i]!.at > entry.at) i -= 1
    const same = i >= 0 && compiled[i]!.at === entry.at
    if (same) {
      const target = compiled[i]!
      target.requests.push(...entry.requests)
      target.sensorRequests.push(...entry.sensorRequests)
      target.manual.push(...entry.manual)
    } else {
      compiled.splice(i + 1, 0, entry)
    }
  }

  /** Apply manual events dated at or before `millis` to the tracked state. */
  const drainManual = (millis: number) => {
    while (manualIndex < sortedManual.length && sortedManual[manualIndex]!.timestamp <= millis) {
      const request = sortedManual[manualIndex]!
      const seconds = presentationSecondsAt(def, request.timestamp)
      const bayCount = (state: SimulationState, areaId: string) =>
        Object.values(state.bays).filter((b) => b.areaId === areaId && b.hasVehicle).length
      // Zone-level truth updates for count-only facilities (bay-level areas
      // already reflect manual events in `cursor`, which the scripted loops
      // read live).
      if (!request.bayId && (request.type === 'arrival' || request.type === 'departure')) {
        const area = areas.find((a) => a.id === request.areaId)
        if (area && !area.layout) {
          const facility = cursor.countOnly[request.areaId]
          if (facility) {
            const next = request.type === 'arrival'
              ? Math.min(facility.totalBays, facility.physicalOccupied + 1)
              : Math.max(0, facility.physicalOccupied - 1)
            cursor = {
              ...cursor,
              countOnly: { ...cursor.countOnly, [request.areaId]: { ...facility, physicalOccupied: next } },
            }
            occupied.set(request.areaId, next)
          }
        }
      } else if (request.bayId) {
        // Bay-level manual events are re-applied during replay (they carry
        // their own bay selection); track their zone-level effect for the
        // scripted delta bookkeeping.
        const area = areas.find((a) => a.id === request.areaId)
        if (area?.layout) {
          const current = bayCount(cursor, request.areaId)
          const next = request.type === 'arrival' ? current + 1 : Math.max(0, current - 1)
          occupied.set(request.areaId, next)
          // Reflect it on the cursor so the scripted compile loop's state
          // matches the tracked occupancy.
          const bay = cursor.bays[request.bayId]
          if (bay) {
            cursor = { ...cursor, bays: { ...cursor.bays, [request.bayId]: { ...bay, hasVehicle: request.type === 'arrival' } } }
          }
        }
      }
      push({ at: seconds, requests: [], sensorRequests: [], manual: [request] })
      manualIndex += 1
    }
  }

  /**
   * A scene with `over`: the same arrivals or departures, but each at its own
   * moment, the last one at the end of the window. Every step looks at the
   * state reached by then, so a manual event in between is counted as well.
   */
  const compileSpread = (scene: Scenario['scenes'][number], over: number) => {
    for (const [areaId, change] of Object.entries(scene.changes!)) {
      const area = areas.find((a) => a.id === areaId)
      if (!area || change === 'unverified' || change === 'recovered') continue
      const target = change === 'full' ? area.totalBays
        : 'occupied' in change ? Math.min(area.totalBays, Math.max(0, change.occupied))
          : Math.round(area.totalBays * Math.min(0.97, Math.max(0, change.share)))
      const reached = () => (area.layout ? occupiedCountForArea(cursor, areaId, area) : cursor.countOnly[areaId]!.physicalOccupied)
      drainManual(campusMillisAt(def, scene.at))
      const total = Math.abs(target - reached())
      for (let i = 1; i <= total; i++) {
        const at = scene.at + (over * i) / total
        const timestamp = campusMillisAt(def, at)
        drainManual(timestamp)
        const now = reached()
        if (now === target) break
        const arriving = now < target
        const bayId = area.layout && Object.values(cursor.bays)
          .filter((b) => b.areaId === areaId && (arriving ? b.selectable && !b.hasVehicle : b.hasVehicle))
          .map((b) => b.id)
          .sort()[0]
        if (area.layout && !bayId) break
        const type = arriving ? 'arrival' as const : 'departure' as const
        const request: SimulationEventRequest = {
          requestId: `sc-${areaId}-${type}-${timestamp}-${seqBase}`, type, timestamp, areaId, source: 'automatic', ...(bayId ? { bayId } : {}),
        }
        const result = reduceEvent(cursor, request, areas)
        if (!result.outcome.accepted) break
        cursor = result.state
        seqBase += 1
        occupied.set(areaId, reached())
        push({ at, requests: [request], sensorRequests: [], manual: [] })
      }
    }
  }

  for (const scene of scenario.scenes) {
    const timestamp = campusMillisAt(def, scene.at)
    if (!scene.changes) continue
    if (scene.over) {
      compileSpread(scene, scene.over)
      continue
    }
    // Manual events dated at or before this scene's time are part of the
    // state this scene's delta is computed from.
    drainManual(timestamp)
    for (const [areaId, change] of Object.entries(scene.changes)) {
      const area = areas.find((a) => a.id === areaId)
      if (!area) continue

      // Sensor events go through the sensor channel.
      if (change === 'unverified') {
        push({
          at: scene.at,
          requests: [],
          sensorRequests: [{ requestId: `sc-${areaId}-offline-${timestamp}`, type: 'sensor-offline', timestamp, areaId, source: 'automatic' }],
          manual: [],
        })
        continue
      }

      // Reconnection claims nothing by itself. The reading that follows verifies the count again.
      if (change === 'recovered') {
        const event = (type: 'sensor-recovered' | 'sensor-reading', order: number) => ({ requestId: `sc-${areaId}-online-${timestamp}-${order}`, type, timestamp, areaId, source: 'automatic' as const })
        push({ at: scene.at, requests: [], sensorRequests: [event('sensor-recovered', 1), event('sensor-reading', 2)], manual: [] })
        continue
      }

      // Compute the target occupancy for this change.
      let target: number
      if (change === 'full') target = area.totalBays
      else if ('occupied' in change) target = Math.min(area.totalBays, Math.max(0, change.occupied))
      else target = Math.round(area.totalBays * Math.min(0.97, Math.max(0, change.share)))
      // The delta is measured from the state actually reached here: scripted
      // events so far plus manual events dated at or before this moment.
      let reached: number
      if (area.layout) {
        reached = Object.values(cursor.bays).filter((b) => b.areaId === areaId && b.hasVehicle).length
      } else {
        reached = cursor.countOnly[areaId]?.physicalOccupied ?? occupied.get(areaId)!
      }
      const delta = target - reached
      if (delta === 0) continue

      const requests: SimulationEventRequest[] = []
      if (area.layout) {
        // Bay-level: arrivals pick selectable vacant bays in id order;
        // departures pick physically occupied bays (restricted included, per
        // the documented physical rule) in id order. Zone-level truth drives
        // the loop so the scripted count always lands exactly.
        let working = cursor
        let current = occupiedCountForArea(working, areaId, area)
        let guard = 0
        while (current !== target && guard < area.totalBays * 2) {
          const arriving = current < target
          const bay = Object.values(working.bays)
            .filter((b) => b.areaId === areaId && (arriving ? b.selectable && !b.hasVehicle : b.hasVehicle))
            .map((b) => b.id)
            .sort()[0]
          if (!bay) break
          const req: SimulationEventRequest = {
            requestId: `sc-${areaId}-${arriving ? 'arrival' : 'departure'}-${timestamp}-${seqBase + requests.length}`,
            type: arriving ? 'arrival' : 'departure',
            timestamp,
            areaId,
            bayId: bay,
            source: 'automatic',
          }
          const r = reduceEvent(working, req, areas)
          if (!r.outcome.accepted) break
          working = r.state
          current = occupiedCountForArea(working, areaId, area)
          requests.push(req)
          guard++
        }
        cursor = working
      } else {
        // Count-only: aggregate events; each one carries the cursor so the
        // next scene's delta is measured from the state reached here.
        for (let i = 0; i < Math.abs(delta); i++) {
          requests.push({
            requestId: `sc-${areaId}-${delta > 0 ? 'arrival' : 'departure'}-${timestamp}-${seqBase + i}`,
            type: delta > 0 ? 'arrival' : 'departure',
            timestamp,
            areaId,
            source: 'automatic',
          })
        }
        const facility = cursor.countOnly[areaId]
        if (facility) {
          cursor = { ...cursor, countOnly: { ...cursor.countOnly, [areaId]: { ...facility, physicalOccupied: target } } }
        }
      }
      occupied.set(areaId, target)
      seqBase += requests.length
      push({ at: scene.at, requests, sensorRequests: [], manual: [] })
    }
  }
  // Any manual events dated after the last scripted scene still belong in
  // the compiled timeline (the replay walk applies them when due).
  drainManual(Number.POSITIVE_INFINITY)
  return compiled
}

/** Deterministic initial state for a scenario: the approved baseline data
 * initialised at the scenario's own campus clock keyframe, so compiled scene
 * events (dated from that keyframe) are never 'in the past' relative to the
 * state they apply to. */
export function buildBaselineFor(scenario: Scenario): SimulationState {
  const def = scenarioDefinition(scenario)
  const base = buildBaselineState()
  return {
    ...base,
    clockMillis: def.clockMinutes * MILLIS_PER_MINUTE,
    sensors: Object.fromEntries(
      Object.entries(base.sensors).map(([id, s]) => [
        id,
        { ...s, lastVerifiedMillis: Math.max(0, def.clockMinutes * MILLIS_PER_MINUTE - 60_000), lastVerifiedOccupied: demoAreas.find((a) => a.id === id)!.occupiedBays },
      ]),
    ) as SimulationState['sensors'],
  }
}

export interface ScenarioReplayResult {
  readonly state: SimulationState
  readonly applied: AppliedSimulationEvent[]
  readonly rejected: { requestId: string; reason: string; detail: string }[]
}

/**
 * Rebuild the canonical state for a target presentation second: start from
 * the scenario's deterministic initial state, apply automatic traffic up to
 * each boundary, then the compiled scene events due by the target. Used for
 * seeking backward, restarting, and initialising a scenario.
 */
export function replayScenarioTo(
  scenario: Scenario,
  areas: ParkingArea[],
  targetSeconds: number,
  manualEvents: SimulationEventRequest[] = [],
): ScenarioReplayResult {
  const def = scenarioDefinition(scenario)
  const targetMillis = campusMillisAt(def, targetSeconds)
  let state = buildBaselineFor(scenario)
  // Seed the RNG deterministically per scenario.
  state = { ...state, randomState: def.seed >>> 0 }
  const applied: AppliedSimulationEvent[] = []
  const rejected: ScenarioReplayResult['rejected'] = []

  // Compiled scene events in chronological order, deduplicated by key.
  const compiled = compileScenario(scenario, areas, manualEvents)
  let compiledIndex = 0

  // Automatic parking activity only for free-running scenarios: a scripted
  // scenario's compiled events ARE the narrative traffic, and automatic
  // draws would overwrite the scripted counts.
  const scripted = compiled.length > 0
  let clock = state.clockMillis
  // Walk minute boundaries to the target, applying compiled events when due.
  while (clock < targetMillis) {
    const nextMinute = Math.floor(clock / MILLIS_PER_MINUTE) * MILLIS_PER_MINUTE + MILLIS_PER_MINUTE
    const stepEnd = Math.min(nextMinute, targetMillis)
    // Compiled events due by stepEnd.
    while (compiledIndex < compiled.length) {
      const entry = compiled[compiledIndex]!
      const atMillis = campusMillisAt(def, entry.at)
      if (atMillis > stepEnd) break
      for (const request of [...entry.requests, ...entry.sensorRequests, ...entry.manual].sort((a, b) => (a.requestId < b.requestId ? -1 : 1))) {
        const r = reduceEvent(state, request, areas)
        if (r.outcome.accepted) {
          state = r.state
          applied.push(r.outcome.event)
        } else {
          rejected.push({ requestId: request.requestId, reason: r.outcome.reason, detail: r.outcome.detail })
        }
      }
      compiledIndex++
    }
    // Automatic traffic for the minutes fully elapsed.
    if (def.demand.automatic && !scripted) {
      const r = advanceTime(state, areas, stepEnd - clock, { ...defaultDemandConfig, intensity: def.demand.intensity, automatic: true })
      state = r.state
      applied.push(...r.applied)
      rejected.push(...r.rejected)
    } else {
      state = { ...state, clockMillis: stepEnd }
    }
    clock = stepEnd
  }
  // Final compiled events due exactly at the target.
  while (compiledIndex < compiled.length) {
    const entry = compiled[compiledIndex]!
    const atMillis = campusMillisAt(def, entry.at)
    if (atMillis > targetMillis) break
    for (const request of [...entry.requests, ...entry.sensorRequests, ...entry.manual].sort((a, b) => (a.requestId < b.requestId ? -1 : 1))) {
      const r = reduceEvent(state, request, areas)
      if (r.outcome.accepted) {
        state = r.state
        applied.push(r.outcome.event)
      } else {
        rejected.push({ requestId: request.requestId, reason: r.outcome.reason, detail: r.outcome.detail })
      }
    }
    compiledIndex++
  }

  state = { ...state, clockMillis: targetMillis }
  state = applyRetention(state)
  return { state, applied, rejected }
}

/** Projected areas for a replayed scenario state. */
export const projectScenarioAreas = (state: SimulationState, areas: ParkingArea[]): ParkingArea[] =>
  projectAreas(state, areas)
