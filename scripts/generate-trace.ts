/**
 * Deterministic demonstration trace generator (Part 6B.2, section 19).
 * Produces a machine-readable JSON trace of the approved 13-step sequence
 * using the actual repository simulation modules. Run with:
 *
 *   npx tsx scripts/generate-trace.ts
 *
 * Output: reports/evidence/demonstration-trace.json
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { demoAreas } from '../src/data/demo/areas'
import { BASELINE_CLOCK, formatSimulatedClock, MILLIS_PER_MINUTE } from '../src/simulation/clock'
import { buildBaselineState, cloneState } from '../src/simulation/initialise'
import { projectAreas } from '../src/simulation/selectors'
import { advanceTime, defaultDemandConfig } from '../src/simulation/scheduler'
import { reduceEvent } from '../src/simulation/reducer'
import { checkInvariants } from '../src/simulation/invariants'

const SEED = 20261230
const steps: Record<string, unknown>[] = []
const record = (step: number, name: string, state: ReturnType<typeof buildBaselineState>, extra: Record<string, unknown> = {}) => {
  const projected = projectAreas(state, demoAreas)
  const totals = projected
    .filter((a) => a.status !== 'unverified')
    .reduce((acc, a) => ({ free: acc.free + (a.totalBays - a.occupiedBays), total: acc.total + a.totalBays }), { free: 0, total: 0 })
  steps.push({
    step,
    name,
    clockMillis: state.clockMillis,
    clockLabel: formatSimulatedClock(state.clockMillis),
    campus: { free: totals.free, total: totals.total },
    eventCount: state.events.length,
    invariantsOk: checkInvariants(state, demoAreas).ok,
    recentEvents: state.events.slice(-4).map((e) => ({ id: 'id' in e ? (e as { id: string }).id : undefined, type: e.eventType ?? (e as unknown as { type: string }).type, timestamp: e.timestamp, areaId: e.targetId })),
    ...extra,
  })
}

// 1. Initialise the approved campus baseline.
let state = buildBaselineState(SEED)
const baselineTotals = (() => {
  const projected = projectAreas(state, demoAreas)
  return projected
    .filter((a) => a.status !== 'unverified')
    .reduce((acc, a) => ({ free: acc.free + (a.totalBays - a.occupiedBays), total: acc.total + a.totalBays }), { free: 0, total: 0 })
})()

// 2. Record initial totals and time.
steps.push({
  step: 1, name: 'initialise baseline',
  seed: SEED, clockMillis: state.clockMillis, clockLabel: formatSimulatedClock(state.clockMillis),
  campus: { free: baselineTotals.free, total: baselineTotals.total },
  invariantsOk: checkInvariants(state, demoAreas).ok,
})
record(2, 'record initial campus totals and time', state)

// 3. Advance simulated time with automatic activity (2 hours).
const auto = advanceTime(state, demoAreas, 120 * MILLIS_PER_MINUTE, { ...defaultDemandConfig, intensity: 1 })
state = auto.state
record(3, 'advance 120 minutes with automatic activity', state, { applied: auto.applied.length, rejected: auto.rejected.length })

// 4. Apply a manual vehicle arrival to an eligible facility.
const facility = 'demo-um-central'
const before = state.countOnly[facility]!.physicalOccupied
const manual = reduceEvent(state, {
  requestId: 'trace-manual-1', type: 'arrival', timestamp: state.clockMillis + MILLIS_PER_MINUTE,
  areaId: facility, vehicleType: 'car', source: 'manual',
}, demoAreas)
state = manual.state
record(4, 'manual arrival at demo-um-central', state, {
  outcome: manual.outcome.accepted ? 'accepted' : 'rejected',
  physicalOccupied: state.countOnly[facility]!.physicalOccupied,
  physicalBefore: before,
})

// 5. Trigger a sensor outage (manual sensor failure).
const outage = reduceEvent(state, {
  requestId: 'trace-outage-1', type: 'sensor-offline', timestamp: state.clockMillis + MILLIS_PER_MINUTE,
  areaId: 'demo-faculty-a', source: 'manual',
}, demoAreas)
state = outage.state
const verifiedAtOutage = state.sensors['demo-faculty-a']!.lastVerifiedOccupied
record(5, 'sensor outage at demo-faculty-a', state, { lastVerifiedOccupied: verifiedAtOutage })

// 6. Physical occupancy changes during the outage (a departure).
const occupiedBay = Object.values(state.bays).find((b) => b.areaId === 'demo-faculty-a' && b.selectable && b.hasVehicle)!
const physicalBefore = Object.values(state.bays).filter((b) => b.areaId === 'demo-faculty-a' && b.hasVehicle).length
const departure = reduceEvent(state, {
  requestId: 'trace-departure-1', type: 'departure', timestamp: state.clockMillis + MILLIS_PER_MINUTE,
  areaId: 'demo-faculty-a', bayId: occupiedBay.id, source: 'manual',
}, demoAreas)
state = departure.state
const physicalAfter = Object.values(state.bays).filter((b) => b.areaId === 'demo-faculty-a' && b.hasVehicle).length
record(6, 'physical departure during outage', state, { physicalBefore, physicalAfter })

// 7. Record the unchanged last verified reading.
record(7, 'last verified reading unchanged', state, {
  lastVerifiedOccupied: state.sensors['demo-faculty-a']!.lastVerifiedOccupied,
  expected: verifiedAtOutage,
  matches: state.sensors['demo-faculty-a']!.lastVerifiedOccupied === verifiedAtOutage,
})

// 8. Restore connectivity without claiming verified data (reconnect only).
const reconnect = reduceEvent(state, {
  requestId: 'trace-reconnect-1', type: 'sensor-recovered', timestamp: state.clockMillis + MILLIS_PER_MINUTE,
  areaId: 'demo-faculty-a', source: 'manual',
}, demoAreas)
state = reconnect.state
const stillUnverified = projectAreas(state, demoAreas).find((a) => a.id === 'demo-faculty-a')!.status
record(8, 'reconnect without reading', state, { projectedStatus: stillUnverified, advertised: false })

// 9. Apply a valid sensor reading.
const reading = reduceEvent(state, {
  requestId: 'trace-reading-1', type: 'sensor-reading', timestamp: state.clockMillis + MILLIS_PER_MINUTE,
  areaId: 'demo-faculty-a', source: 'manual',
}, demoAreas)
state = reading.state
record(9, 'valid sensor reading', state, {
  outcome: reading.outcome.accepted ? 'accepted' : 'rejected',
})

// 10. Record the recovered availability.
const recovered = projectAreas(state, demoAreas).find((a) => a.id === 'demo-faculty-a')!
record(10, 'recovered availability', state, {
  areaStatus: recovered.status,
  occupiedBays: recovered.occupiedBays,
})

// 11. Advance across midnight.
const toMidnight = 24 * 60 - Math.floor(state.clockMillis / MILLIS_PER_MINUTE) + 30
const acrossMidnight = advanceTime(state, demoAreas, toMidnight * MILLIS_PER_MINUTE, { ...defaultDemandConfig, automatic: false })
state = acrossMidnight.state
record(11, 'advance across midnight (no automatic activity)', state, {
  clockLabel: formatSimulatedClock(state.clockMillis),
  applied: acrossMidnight.applied.length,
})

// 12. Reset to the approved baseline.
let resetState = cloneState(buildBaselineState(SEED))
const resetTotals = (() => {
  const projected = projectAreas(resetState, demoAreas)
  return projected
    .filter((a) => a.status !== 'unverified')
    .reduce((acc, a) => ({ free: acc.free + (a.totalBays - a.occupiedBays), total: acc.total + a.totalBays }), { free: 0, total: 0 })
})()
record(12, 'reset to approved baseline', resetState, {
  campus: resetTotals,
  matchesBaseline: resetTotals.free === baselineTotals.free && resetTotals.total === baselineTotals.total
    && resetState.clockMillis === BASELINE_CLOCK.millis,
})

// 13. Repeat the same sequence from the seed and compare results.
const repeat = (): string[] => {
  let s = buildBaselineState(SEED)
  const seq: string[] = []
  const r1 = advanceTime(s, demoAreas, 120 * MILLIS_PER_MINUTE, { ...defaultDemandConfig, intensity: 1 })
  s = r1.state
  seq.push(...r1.applied.map((e) => `${e.id}:${e.type}:${e.timestamp}:${e.areaId}`))
  const m = reduceEvent(s, { requestId: 'trace-manual-1', type: 'arrival', timestamp: s.clockMillis + MILLIS_PER_MINUTE, areaId: facility, source: 'manual' }, demoAreas)
  s = m.state
  seq.push(m.outcome.accepted ? 'manual:accepted' : 'manual:rejected')
  const o = reduceEvent(s, { requestId: 'trace-outage-1', type: 'sensor-offline', timestamp: s.clockMillis + MILLIS_PER_MINUTE, areaId: 'demo-faculty-a', source: 'manual' }, demoAreas)
  s = o.state
  const d = reduceEvent(s, {
    requestId: 'trace-departure-1', type: 'departure', timestamp: s.clockMillis + MILLIS_PER_MINUTE, areaId: 'demo-faculty-a',
    bayId: Object.values(s.bays).find((b) => b.areaId === 'demo-faculty-a' && b.selectable && b.hasVehicle)!.id, source: 'manual',
  }, demoAreas)
  s = d.state
  seq.push('snapshot:' + String(s.sensors['demo-faculty-a']!.lastVerifiedOccupied))
  return seq
}
const firstRun = repeat()
const secondRun = repeat()
record(13, 'repeat sequence and compare', resetState, {
  identical: JSON.stringify(firstRun) === JSON.stringify(secondRun),
  comparedEvents: firstRun.length,
})

const output = {
  generator: 'scripts/generate-trace.ts',
  seed: SEED,
  generatedWith: 'actual repository simulation modules (src/simulation)',
  note: 'All occupancy, sensor readings and demand are synthetic demonstration data, not UM parking statistics.',
  steps,
}
mkdirSync('reports/evidence', { recursive: true })
writeFileSync('reports/evidence/demonstration-trace.json', JSON.stringify(output, null, 2))
console.log(`Trace written: ${steps.length} steps; repeat identical = ${steps.at(-1) ? (steps.at(-1) as { identical?: boolean }).identical : 'n/a'}`)
