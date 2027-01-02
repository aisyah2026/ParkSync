// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { findScenario } from '../../showcase/data/scenarios'
import { journeyCinemaScenario } from '../../showcase/data/journeyCinema'
import { replayScenarioTo, compileScenario } from '../scenarioController'
import { demoAreas } from '../../data/demo/areas'
import { renderHook } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { ParkingScenarioContext } from '../../hooks/ParkingScenarioContext'
import { useParkingOptions } from '../../hooks/useParkingData'
import { eventTime } from '../../showcase/timeline'
import { projectAreas } from '../selectors'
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
    expect(titles).toHaveLength(12)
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

    const at = (seconds: number, id = faculty.id) => parkedAt(replayScenarioTo(scenario, demoAreas, seconds), id)
    // Busy period 36 to 76, then 79 during the drive, then the last space.
    expect(at(0)).toBe(36)
    expect(at(10)).toBe(76)
    expect(at(26)).toBe(76)
    expect(at(38)).toBe(79)
    // Detection at 45 s does not count the car. The processed reading at 58 s does.
    expect(at(57.9)).toBe(79)
    expect(at(58)).toBe(faculty.totalBays)
    expect(availabilityLevel({ ...faculty, occupiedBays: at(58), status: 'occupied' })).toBe('full')
    // KK10 changes only when the driver parks.
    expect(at(89.9, alternativeId)).toBe(58)
    expect(at(90, alternativeId)).toBe(59)
    const end = replayScenarioTo(scenario, demoAreas, scenario.seconds)
    expect(parkedAt(end, faculty.id)).toBe(faculty.totalBays)
    expect(parkedAt(end, alternativeId)).toBe(59)
    // UM Central is only listed as another choice.
    expect(end.state.countOnly['demo-um-central']?.physicalOccupied).toBe(areasById.get('demo-um-central')!.occupiedBays)
  })

  it('has one arrival event, at its own moment, for every change in a count', () => {
    const compiled = compileScenario(findScenario('cinema'), demoAreas)
    for (const entry of compiled) expect(entry.requests).toHaveLength(1)
    const events = compiled.flatMap((entry) => entry.requests)
    expect(events.every((r) => r.type === 'arrival')).toBe(true)
    expect(events.filter((r) => r.areaId === 'demo-faculty-a')).toHaveLength(44)
    expect(events.filter((r) => r.areaId === 'demo-kk10')).toHaveLength(1)
    expect(new Set(events.map((r) => r.requestId)).size).toBe(45)
    expect(new Set(events.map((r) => r.timestamp)).size).toBe(45)
  })

  it('states the figures that the replay reaches in its event lines', () => {
    const scenario = findScenario('cinema')
    let checked = 0
    for (const scene of scenario.scenes) {
      const stated = scene.event?.text.match(/(\d+) free/)
      if (!stated) continue
      const area = demoAreas.find((item) => item.id === scene.areaId)!
      const { state } = replayScenarioTo(scenario, demoAreas, eventTime(scene))
      const occupied = Object.values(state.bays).filter((b) => b.areaId === area.id && b.hasVehicle).length
      expect(area.totalBays - occupied, scene.title).toBe(Number(stated[1]))
      checked += 1
    }
    expect(checked).toBe(4)
  })

  it('recommends Faculty zone A with four spaces left, and offers KK10 first once it is full', () => {
    const scenario = findScenario('cinema')
    const optionsAt = (seconds: number) => {
      const areas = projectAreas(replayScenarioTo(scenario, demoAreas, seconds).state, demoAreas)
      const wrapper = ({ children }: { children: ReactNode }) => createElement(ParkingScenarioContext.Provider, { value: { areas, role: scenario.role, vehicle: scenario.vehicle, trips: scenario.trips } }, children)
      return renderHook(() => useParkingOptions('fsktm'), { wrapper }).result.current
    }
    expect(optionsAt(22).recommended?.area.id).toBe('demo-faculty-a')
    const full = optionsAt(64)
    expect(full.recommended?.area.id).toBe('demo-kk10')
    expect(full.open.map((option) => option.area.id)).not.toContain('demo-faculty-a')
  })

  it('counts a manual arrival during the busy period, and still lands on the scripted figure', () => {
    const scenario = findScenario('cinema')
    const start = scenario.clock * 60_000
    const bay = Object.values(replayScenarioTo(scenario, demoAreas, 0).state.bays).filter((b) => b.areaId === 'demo-faculty-a' && b.selectable && !b.hasVehicle).map((b) => b.id).sort().at(-1)!
    const manual = [{ requestId: 'manual-1', type: 'arrival' as const, timestamp: start + 5_100, areaId: 'demo-faculty-a', bayId: bay, source: 'manual' as const }]
    const result = replayScenarioTo(scenario, demoAreas, 12, manual)
    expect(result.rejected).toEqual([])
    expect(Object.values(result.state.bays).filter((b) => b.areaId === 'demo-faculty-a' && b.hasVehicle)).toHaveLength(76)
  })

  it('replays identically, also after a backward seek', () => {
    const scenario = findScenario('cinema')
    const first = replayScenarioTo(scenario, demoAreas, scenario.seconds)
    expect(replayScenarioTo(scenario, demoAreas, scenario.seconds).state).toEqual(first.state)
    const parked = (seconds: number) => Object.values(replayScenarioTo(scenario, demoAreas, seconds).state.bays).filter((b) => b.areaId === 'demo-faculty-a' && b.hasVehicle).length
    expect(parked(5)).toBe(56)
    expect(parked(0)).toBe(36)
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
