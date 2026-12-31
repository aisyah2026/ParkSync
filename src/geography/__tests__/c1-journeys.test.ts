import { describe, expect, it } from 'vitest'
import { demoAreas } from '../../data/demo/areas'
import { journeyCinemaScenario as cinema } from '../../showcase/data/journeyCinema'
import { legFor, travelAt } from '../../showcase/cinematicTravel'
import { buildJourney, driveBetween, JOURNEY_START, walkFrom, type JourneyLeg } from '../demoVehicle'
import { geoLandmarks, geoParking } from '../geographicSelectors'
import { parkingLayout } from '../parkingGeometry'
import { snapToRoad } from '../roadRouting'
import { eventTime } from '../../showcase/timeline'
import { clearBearing, hiddenPoints } from '../viewBearing'
import { buildingMeshSpecs, parkingMeshSpecs } from '../scene3d'
import { pointInPolygon } from '../validation'

const local = (p: { x: number; z: number }) => ({ x: p.x, y: -p.z })
const steps = (leg: JourneyLeg) => leg.path.slice(1).map((p, i) => Math.hypot(p.x - leg.path[i]!.x, p.z - leg.path[i]!.z))

/** Points every metre along a leg. */
const walkAlong = (leg: JourneyLeg) => leg.path.slice(1).flatMap((b, i) => {
  const a = leg.path[i]!
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z))
  return Array.from({ length: n }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n }))
})

describe('C1.1 journeys follow the mapped roads', () => {
  it('reaches every parking facility with a continuous drive that ends inside it', () => {
    const start = snapToRoad(JOURNEY_START)!.point
    for (const facility of geoParking) {
      const { drive } = buildJourney(facility.id, 'fsktm')!
      expect(drive.edgeIds.length, facility.id).toBeGreaterThan(0)
      const first = local(drive.path[0]!)
      expect(Math.hypot(first.x - start.x, first.y - start.y), facility.id).toBeLessThan(1)
      expect(pointInPolygon(local(drive.path.at(-1)!), parkingLayout(facility.id)!.outline), facility.id).toBe(true)
      // A route, not a tour of the campus: the old one was 54 km long.
      expect(drive.lengthM, facility.id).toBeLessThan(3000)
    }
  })

  it('stays on roads between the start and the parking access', () => {
    const { drive } = buildJourney('demo-faculty-a', 'fsktm')!
    // Past its road point, the access way is on the parking area's own ground.
    const offRoad = parkingLayout('demo-faculty-a')!.way.length - 1
    for (const p of drive.path.slice(0, -offRoad)) expect(snapToRoad(local(p))!.offset).toBeLessThan(0.5)
    expect(Math.max(...steps(drive))).toBeLessThan(250)
  })

  it('does not take the drive or the walk through a building', () => {
    const buildings = buildingMeshSpecs().map((b) => b.polygon.map(local))
    const legs = [buildJourney('demo-faculty-a', 'fsktm')!.drive, driveBetween('demo-faculty-a', 'demo-kk10')!, walkFrom('demo-faculty-a', 'fsktm')!, walkFrom('demo-kk10', 'fsktm')!]
    for (const leg of legs) for (const p of walkAlong(leg)) expect(buildings.some((b) => pointInPolygon(local(p), b))).toBe(false)
  })

  it('redirects from the road, never from inside the full area', () => {
    const drives = cinema.scenes.flatMap((scene, i) => (scene.route?.kind === 'driving' ? [i] : []))
    const change = drives.find((i) => cinema.scenes[i]!.route!.areaId === 'demo-kk10')!
    const before = travelAt(cinema, change - 1, 1, 0).car!
    const after = travelAt(cinema, change, 0, 0).car!
    expect(Math.hypot(before.x - after.x, before.z - after.z)).toBeLessThan(1)
    const inside = (car: { x: number; z: number }, id: string) => pointInPolygon(local(car), parkingLayout(id)!.outline)
    // At every moment before the redirect the guided car is on the road.
    for (const i of drives.filter((n) => n < change)) for (let s = 0; s <= 1; s += 0.05) expect(inside(travelAt(cinema, i, s, 0).car!, 'demo-faculty-a')).toBe(false)
    expect(inside(travelAt(cinema, change, 1, 0).car!, 'demo-kk10')).toBe(true)
    // The walk begins where the car stands and ends at the faculty.
    const walk = legFor(cinema, cinema.scenes.findIndex((scene) => scene.route?.kind === 'walking'))!
    const parked = legFor(cinema, change)!.path.at(-1)!
    expect(walk.path[0]).toEqual(parked)
    const door = local(walk.path.at(-1)!)
    const fsktm = geoLandmarks.find((l) => l.id === 'fsktm')!
    expect(Math.min(...fsktm.buildings!.flatMap((b) => b.polygon.map((p) => Math.hypot(p.x - door.x, p.y - door.y))))).toBeLessThan(5)
  })

  it('continues each drive where the scene before it stopped', () => {
    cinema.scenes.forEach((scene, i) => {
      const previous = cinema.scenes[i - 1]
      if (scene.route?.kind !== 'driving' || previous?.route?.kind !== 'driving') return
      const a = travelAt(cinema, i - 1, 1, 0).car!
      const b = travelAt(cinema, i, 0, 0).car!
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(1)
    })
  })

  it('brings the other car into its space when the count changes, not before', () => {
    const i = cinema.scenes.findIndex((scene) => scene.visitor)
    const scene = cinema.scenes[i]!
    const inside = (time: number) => pointInPolygon(local(travelAt(cinema, i, 0, time).visitor!), parkingLayout(scene.areaId!)!.outline)
    expect(travelAt(cinema, i - 1, 1, scene.at).visitor).toBeNull()
    expect(inside(scene.at)).toBe(false)
    expect(inside(eventTime(scene))).toBe(true)
    // The sensor reports only once the car stands there.
    expect(travelAt(cinema, i, 0, eventTime(scene) - 0.1).sensingId).toBeNull()
    expect(travelAt(cinema, i, 0, eventTime(scene)).sensingId).toBe('demo-faculty-a')
  })

  it('shows trip figures that match the drawn routes', () => {
    const trips = cinema.trips!
    const close = (shown: number, leg: JourneyLeg) => expect(Math.abs(shown - leg.lengthM)).toBeLessThanOrEqual(10)
    close(trips['demo-faculty-a']!.driveMetres, buildJourney('demo-faculty-a', 'fsktm')!.drive)
    close(trips['demo-faculty-a']!.walkMetres, walkFrom('demo-faculty-a', 'fsktm')!)
    close(trips['demo-kk10']!.driveMetres, legFor(cinema, cinema.scenes.findIndex((scene) => scene.route?.areaId === 'demo-kk10'))!)
    close(trips['demo-kk10']!.walkMetres, walkFrom('demo-kk10', 'fsktm')!)
    close(trips['demo-um-central']!.driveMetres, buildJourney('demo-um-central', 'fsktm')!.drive)
  })

  it('gives the same picture at the same playhead position', () => {
    cinema.scenes.forEach((_, i) => expect(travelAt(cinema, i, 0.4, 50)).toEqual(travelAt(cinema, i, 0.4, 50)))
  })
})

describe('C1.2 camera', () => {
  it('sees every parking area without a building in the way', () => {
    const buildings = buildingMeshSpecs()
    for (const spec of parkingMeshSpecs()) expect(hiddenPoints(spec.boundary, clearBearing(spec.boundary, buildings), buildings), spec.facilityId).toBe(0)
  })
})

describe('C1.1 parking surfaces', () => {
  it('draws all thirteen facilities, and marks assumed outlines', () => {
    const specs = parkingMeshSpecs()
    expect(specs).toHaveLength(13)
    expect(specs.every((spec) => spec.boundary.length >= 4)).toBe(true)
    expect(specs.filter((spec) => !spec.illustrative).map((spec) => spec.facilityId).sort()).toEqual(['demo-faculty-a', 'demo-kk10', 'demo-sports'])
  })

  it('draws marked spaces only where the simulation has bays, and never more than it has', () => {
    for (const spec of parkingMeshSpecs()) {
      const area = demoAreas.find((item) => item.id === spec.facilityId)!
      if (area.hasBayLevelData) expect(spec.stalls.length, area.id).toBeGreaterThan(0)
      else expect(spec.stalls, area.id).toHaveLength(0)
      expect(spec.stalls.length).toBeLessThanOrEqual(area.totalBays)
    }
  })

  it('puts no building block on the KK10 car park', () => {
    const middle = parkingLayout('demo-kk10')!.stalls[4]!.centre
    expect(buildingMeshSpecs().some((b) => pointInPolygon(middle, b.polygon.map(local)))).toBe(false)
  })
})
