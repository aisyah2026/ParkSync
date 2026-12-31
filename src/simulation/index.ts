/**
 * Public surface of the simulation module. Consumers (from Part 6B.2) should
 * import from here only; nothing outside src/simulation imports the store
 * directly, and no component imports it at all until the integration
 * checkpoints are approved.
 */
export { BASELINE_MINUTES, BASELINE_CLOCK, clockFromMillis, formatSimulatedClock, millisForMinutes, minutesAfterMidnight, advanceMillis } from './clock'
export type { SimulationClock } from './clock'
export { DEFAULT_SEED, createSeededRandom } from './random'
export type { SeededRandom } from './random'
export type { CountOnlyFacility, SensorState, SensorOutage, SimulatedBay, SimulationInit, SimulationState } from './types'
export { buildBaselineState, cloneInit, cloneState, createInitFromBaseline } from './initialise'
export { campusTotals, knownBayCount, occupiedCountForArea, physicalVehicleCount, projectAreas, projectClock, refreshSensorReadings } from './selectors'
export type { AppliedSimulationEvent, SimulationEventOutcome, SimulationEventRejection, SimulationEventRequest, SimulationEventSource, SimulationEventType } from './events'
export { reduceEvent } from './reducer'
export { categoryProfiles, defaultDemandConfig, profileForArea } from './demand'
export type { DemandConfig, DemandProfile } from './demand'
export { EVENT_HISTORY_LIMIT, advanceTime, applyRetention } from './scheduler'
export { createSimulationRuntime } from './runtime'
export type { SimulationRuntime, RuntimeOptions, RuntimeTimers } from './runtime'
export { checkInvariants } from './invariants'
export type { InvariantReport } from './invariants'
export { useSimulationStore } from './useSimulationStore'
