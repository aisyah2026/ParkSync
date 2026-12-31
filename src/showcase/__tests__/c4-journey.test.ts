import { describe, expect, it } from 'vitest'
import { demoAreas } from '../../data/demo/areas'
import { guidanceAt } from '../../geography/guidance'
import { surroundingBuildings, waterAreas, woodAreas } from '../../geography/surroundings'
import { treeSpecs } from '../../geography/landscape'
import { pointInPolygon } from '../../geography/validation'
import { compileScenario, projectScenarioAreas, replayScenarioTo } from '../../simulation/scenarioController'
import { findScenario } from '../data/scenarios'
import { journeyCinemaScenario as cinema } from '../data/journeyCinema'
import { legFor, travelAt } from '../cinematicTravel'
import { flowAt, metresLeft, routeShareAt, sceneIndexAt, sceneShare } from '../timeline'

const freeAt = (id: string, time: number) => {
  const area = projectScenarioAreas(replayScenarioTo(cinema, demoAreas, time).state, demoAreas).find((a) => a.id === id)!
  return area.totalBays - area.occupiedBays
}
const travel = (time: number) => { const i = sceneIndexAt(cinema, time); return travelAt(cinema, i, sceneShare(cinema, i, time), time) }

describe('C4 sensor sequence', () => {
  it('counts each detected car once, at the moment the effects announce it', () => {
    for (const d of cinema.detections!) {
      expect([d.at, d.sent, d.cloud, d.counted, d.until]).toEqual([d.at, d.sent, d.cloud, d.counted, d.until].toSorted((a, b) => a - b))
      expect(freeAt(d.areaId, d.counted - 0.05) - freeAt(d.areaId, d.counted)).toBe(1)
      const arrivals = compileScenario(cinema, demoAreas).flatMap((entry) => entry.requests).filter((r) => r.areaId === d.areaId && Math.abs((r.timestamp - cinema.clock * 60_000) / 1000 - d.counted) < 0.5)
      expect(arrivals).toHaveLength(1)
    }
  })
  it('passes through every step in order', () => {
    const steps = [44, 46, 50, 54, 58.5, 60].map((time) => flowAt(cinema, cinema.scenes[sceneIndexAt(cinema, time)]!, time))
    expect(steps).toEqual([0, 1, 2, 3, 4, 5])
  })
})

describe('C4 phone', () => {
  it('counts the metres down while the car moves, and never shows one fixed figure', () => {
    const i = cinema.scenes.findIndex((s) => s.route?.areaId === 'demo-kk10')
    const total = cinema.trips!['demo-kk10']!.driveMetres!
    const shown = [73, 76, 79, 82, 85.9].map((time) => metresLeft(total, routeShareAt(cinema, i, time)))
    expect(shown[0]).toBe(total)
    expect(shown).toEqual([...new Set(shown)].toSorted((a, b) => b - a))
    expect(shown.at(-1)).toBeLessThan(20)
  })
  it('ends its directions at the space', () => {
    const leg = legFor(cinema, cinema.scenes.findIndex((s) => s.route?.areaId === 'demo-kk10'))!
    expect(guidanceAt(leg, 0, 'driving', 'KK10 bays').metres).toBeGreaterThan(guidanceAt(leg, 0.5, 'driving', 'KK10 bays').metres)
    expect(guidanceAt(leg, 1, 'driving', 'KK10 bays').manoeuvre).toBe('arrive')
  })
  it('shows the choice only after the driver makes it, and changes the route after that', () => {
    const scene = cinema.scenes.find((s) => s.choice)!
    expect(travel(scene.at + scene.choice!.after - 0.1).choiceId).toBeNull()
    expect(travel(scene.at + scene.choice!.after).choiceId).toBe('demo-kk10')
    expect(cinema.scenes[cinema.scenes.indexOf(scene) + 1]!.route!.areaId).toBe('demo-kk10')
  })
})

describe('C4 sensor outage scenario', () => {
  it('marks the area as not verified, then trusts it again after the sensors reconnect', () => {
    const scenario = findScenario('sensor')
    const lost = scenario.scenes.flatMap((s) => Object.entries(s.changes ?? {})).find(([, change]) => change === 'unverified')
    const back = scenario.scenes.find((s) => Object.values(s.changes ?? {}).includes('recovered'))!
    const id = Object.entries(back.changes!).find(([, change]) => change === 'recovered')![0]
    if (lost) expect(lost[0]).toBe(id)
    const status = (time: number) => projectScenarioAreas(replayScenarioTo(scenario, demoAreas, time).state, demoAreas).find((a) => a.id === id)!.status
    expect(status(back.at - 0.5)).toBe('unverified')
    expect(status(scenario.seconds)).not.toBe('unverified')
    expect(replayScenarioTo(scenario, demoAreas, scenario.seconds).rejected).toEqual([])
  })
})

describe('C4 surroundings', () => {
  it('fills the campus from mapped outlines', () => {
    expect(surroundingBuildings().length).toBeGreaterThan(2000)
    expect(waterAreas().length).toBeGreaterThan(5)
    expect(woodAreas().length).toBeGreaterThan(50)
  })
  it('plants no tree inside a building', () => {
    const homes = surroundingBuildings()
    const trees = treeSpecs()
    const inside = trees.filter((_, i) => i % 15 === 0).filter((t) => homes.some((b) => Math.abs(b.polygon[0]!.x - t.x) < 120 && pointInPolygon({ x: t.x, y: t.z }, b.polygon.map((p) => ({ x: p.x, y: p.z })))))
    expect(inside).toHaveLength(0)
  })
})
