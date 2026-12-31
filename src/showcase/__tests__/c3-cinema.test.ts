import { describe, expect, it } from 'vitest'
import { buildingMeshSpecs, parkingMeshSpecs } from '../../geography/scene3d'
import { trafficCar, trafficLanes } from '../../geography/traffic'
import { pointInPolygon } from '../../geography/validation'
import { cameraAt, veilAt } from '../cinematicCamera'
import { legFor, travelAt } from '../cinematicTravel'
import { journeyCinemaScenario as cinema } from '../data/journeyCinema'
import { eventTime, sceneIndexAt, sceneShare } from '../timeline'

const at = (time: number) => cameraAt(cinema, sceneIndexAt(cinema, time), time)
const flat = (polygon: { x: number; z: number }[]) => polygon.map((p) => ({ x: p.x, y: p.z }))

describe('camera of the cinematic scenario', () => {
  it('depends on the playhead alone', () => {
    const first = [5, 33, 45, 60, 80].map(at)
    at(97)
    expect([5, 33, 45, 60, 80].map(at)).toEqual(first)
  })
  it('moves smoothly inside a scene and never enters a building', () => {
    const walls = buildingMeshSpecs().map((b) => ({ height: b.height, outline: flat(b.polygon) }))
    cinema.scenes.forEach((scene, i) => {
      const end = cinema.scenes[i + 1]?.at ?? cinema.seconds
      let before = cameraAt(cinema, i, scene.at)
      for (let t = scene.at + 0.1; t < end; t += 0.1) {
        const pose = cameraAt(cinema, i, t)
        expect(pose.position.every(Number.isFinite)).toBe(true)
        expect(Math.hypot(...pose.position.map((v, k) => v - before.position[k]!)), `scene ${i + 1} at ${t.toFixed(1)}`).toBeLessThan(25)
        const [x, y, z] = pose.position
        expect(walls.some((w) => y < w.height + 3 && pointInPolygon({ x, y: z }, w.outline)), `scene ${i + 1} at ${t.toFixed(1)}`).toBe(false)
        before = pose
      }
    })
  })
  it('covers only cuts with cloud, and is clear within a second', () => {
    const cloudy = cinema.scenes.filter((scene) => veilAt(cinema, scene.at) > 0.9)
    expect(cloudy.length).toBeGreaterThan(0)
    for (const scene of cinema.scenes) expect(veilAt(cinema, scene.at + 1)).toBe(0)
  })
})

describe('technology effects', () => {
  it('start at the detected vehicle, when its count changes', () => {
    for (const scene of cinema.scenes.filter((s) => s.event?.kind === 'sensor')) {
      const i = cinema.scenes.indexOf(scene)
      const moment = eventTime(scene)
      expect(travelAt(cinema, i, sceneShare(cinema, i, moment - 0.1), moment - 0.1).sensed).toBeNull()
      const travel = travelAt(cinema, i, sceneShare(cinema, i, moment), moment)
      const lot = parkingMeshSpecs().find((p) => p.facilityId === scene.areaId)!
      expect(travel.sensed!.since).toBe(0)
      expect(pointInPolygon({ x: travel.sensed!.at!.x, y: travel.sensed!.at!.z }, flat(lot.boundary))).toBe(true)
    }
  })
})

describe('background traffic', () => {
  it('stays off every road of the guided driver', () => {
    const guided = new Set(cinema.scenes.flatMap((scene, i) => (scene.route?.kind === 'driving' ? legFor(cinema, i)!.edgeIds : [])))
    expect(trafficLanes().length).toBeGreaterThan(4)
    expect(trafficLanes().flatMap((lane) => lane.edgeIds).filter((id) => guided.has(id))).toEqual([])
  })
  it('never enters a parking area and repeats exactly', () => {
    const lots = parkingMeshSpecs().map((p) => flat(p.boundary))
    for (const lane of trafficLanes()) for (const car of lane.cars) for (const time of [0, 20, 60]) {
      const place = trafficCar(lane, car.start, time)
      expect(trafficCar(lane, car.start, time)).toEqual(place)
      if (place.scale > 0.1) expect(lots.some((lot) => pointInPolygon({ x: place.x, y: place.z }, lot))).toBe(false)
    }
  })
})
