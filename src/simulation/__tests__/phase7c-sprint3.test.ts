import { describe, expect, it } from 'vitest'
import { findScenario } from '../../showcase/data/scenarios'
import { journeyCinemaScenario } from '../../showcase/data/journeyCinema'
import { replayScenarioTo, compileScenario } from '../scenarioController'
import { demoAreas } from '../../data/demo/areas'
import { availabilityLevel } from '../../utils/availability'

/**
 * Sprint 3 (Checkpoints 3B/3C) verification: the cinematic 3D scenario is a
 * genuine Director scenario — plain data, replayed by the canonical
 * deterministic controller, so the 3D viewport, phone overlay and
 * presentation figures all read the same canonical state, and pause/seek/
 * restart/page-leave never duplicate occupancy changes.
 */
describe('Sprint 3 cinematic 3D scenario', () => {
  it('is registered as the eighth scenario with the FSKTM destination preserved', () => {
    expect(findScenario('cinema')).toBe(journeyCinemaScenario)
    const scenario = findScenario('cinema')
    expect(scenario.destinationId).toBe('fsktm')
    expect(scenario.role).toBe('student')
    // Every scene is a genuinely 3D scene (Sprint 3 3C documentation rule).
    expect(scenario.scenes.every((scene) => scene.shot.preset === 'cinematic3d')).toBe(true)
    const titles = scenario.scenes.map((scene) => scene.title)
    expect(titles).toHaveLength(9)
    expect(scenario.seconds).toBeGreaterThan(0)
  })

  it('keeps the seven 2D scenarios unchanged and selectable', () => {
    for (const id of ['normal', 'peak', 'full', 'sensor', 'iot', 'journey', 'compare'] as const) {
      const scenario = findScenario(id)
      expect(scenario.id).toBe(id)
      expect(scenario.scenes.every((scene) => scene.shot.preset !== 'cinematic3d')).toBe(true)
    }
  })

  it('drives occupancy through the canonical replay, never a separate visual counter', () => {
    const scenario = findScenario('cinema')
    const areasById = new Map(demoAreas.map((area) => [area.id, area]))
    const faculty = areasById.get('demo-faculty-a')!
    const alternativeId = scenario.alternativeId!
    expect(alternativeId).toBe('demo-kk10')
    const parkedAt = (replay: ReturnType<typeof replayScenarioTo>, id: string) => Object.values(replay.state.bays).filter((b) => b.areaId === id && b.hasVehicle).length

    // Before the scripted arrival: baseline occupancy.
    const early = replayScenarioTo(scenario, demoAreas, 20)
    const earlyFaculty = Object.values(early.state.bays).filter((b) => b.areaId === faculty.id && b.hasVehicle).length
    expect(earlyFaculty).toBe(36)

    // Sensor scene (t=40): exactly one arrival applied — 37.
    const detected = replayScenarioTo(scenario, demoAreas, 45)
    const detectedFaculty = Object.values(detected.state.bays).filter((b) => b.areaId === faculty.id && b.hasVehicle).length
    expect(detectedFaculty).toBe(37)

    // Full scene (t=52): the recommended facility is full through the store.
    const full = replayScenarioTo(scenario, demoAreas, 56)
    const fullFaculty = Object.values(full.state.bays).filter((b) => b.areaId === faculty.id && b.hasVehicle).length
    expect(fullFaculty).toBe(faculty.totalBays)
    expect(availabilityLevel({ ...faculty, occupiedBays: fullFaculty, status: 'occupied' })).toBe('full')

    // KK10 changes only when the driver arrives (t=70): 58 to 59.
    expect(parkedAt(replayScenarioTo(scenario, demoAreas, 69), alternativeId)).toBe(58)
    expect(parkedAt(replayScenarioTo(scenario, demoAreas, 71), alternativeId)).toBe(59)

    // End: figures unchanged from t=70 (no drift after the last scripted event).
    const end = replayScenarioTo(scenario, demoAreas, scenario.seconds)
    expect(Object.values(end.state.bays).filter((b) => b.areaId === faculty.id && b.hasVehicle).length).toBe(faculty.totalBays)
    expect(parkedAt(end, alternativeId)).toBe(59)
    // UM Central is only listed as another choice.
    expect(end.state.countOnly['demo-um-central']?.physicalOccupied).toBe(areasById.get('demo-um-central')!.occupiedBays)
  })

  it('applies each scripted event exactly once per replay position and replays identically after a backward seek', () => {
    const scenario = findScenario('cinema')
    const first = replayScenarioTo(scenario, demoAreas, scenario.seconds)
    // Replaying to the same position is idempotent (Director pause/reseek).
    const second = replayScenarioTo(scenario, demoAreas, scenario.seconds)
    expect(second.state).toEqual(first.state)
    // Backward seek rebuilds from the deterministic baseline: the scenario
    // restart contract (Sprint 3 3C).
    const backward = replayScenarioTo(scenario, demoAreas, 12)
    const backwardFaculty = Object.values(backward.state.bays).filter((b) => b.areaId === 'demo-faculty-a' && b.hasVehicle).length
    expect(backwardFaculty).toBe(36)
    // No event is duplicated: exactly one scripted batch per change scene.
    const compiled = compileScenario(scenario, demoAreas)
    const arrivalBatch = compiled.filter((entry) => entry.requests.some((r) => r.areaId === 'demo-faculty-a'))
    expect(arrivalBatch).toHaveLength(2) // occupied 37, then full
    // One extra occupied space at KK10 is one arrival event.
    const kk10 = compiled.flatMap((entry) => entry.requests.filter((r) => r.areaId === 'demo-kk10'))
    expect(kk10.map((r) => r.type)).toEqual(['arrival'])
  })

  it('compiles without rejections from the scenario controller', () => {
    const scenario = findScenario('cinema')
    const result = replayScenarioTo(scenario, demoAreas, scenario.seconds)
    expect(result.rejected).toEqual([])
  })

  it('sends no bay for count-only facilities, and a real bay for the arrival at KK10', () => {
    const scenario = findScenario('cinema')
    const byId = new Map(demoAreas.map((area) => [area.id, area]))
    for (const request of compileScenario(scenario, demoAreas).flatMap((entry) => entry.requests)) {
      if (!byId.get(request.areaId!)!.layout) expect(request.bayId).toBeUndefined()
      if (request.areaId === 'demo-kk10') expect(request.bayId).toBeDefined()
    }
  })
})
