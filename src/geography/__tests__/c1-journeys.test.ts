import { describe, expect, it } from 'vitest'
import { demoAreas } from '../../data/demo/areas'
import { journeyCinemaScenario as cinema } from '../../showcase/data/journeyCinema'
import { legFor, travelAt } from '../../showcase/cinematicTravel'
import { buildJourney, driveBetween, JOURNEY_START, walkFrom, type JourneyLeg } from '../demoVehicle'
import { geoLandmarks, geoParking } from '../geographicSelectors'
import { parkingLayout } from '../parkingGeometry'
import { snapToRoad } from '../roadRouting'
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
    for (const p of drive.path.slice(0, -2)) expect(snapToRoad(local(p))!.offset).toBeLessThan(0.5)
    expect(Math.max(...steps(drive))).toBeLessThan(250)
  })

  it('does not take the drive or the walk through a building', () => {
    const buildings = buildingMeshSpecs().map((b) => b.polygon.map(local))
    const legs = [buildJourney('demo-faculty-a', 'fsktm')!.drive, driveBetween('demo-faculty-a', 'demo-kk10')!, walkFrom('demo-faculty-a', 'fsktm')!, walkFrom('demo-kk10', 'fsktm')!]
    for (const leg of legs) for (const p of walkAlong(leg)) expect(buildings.some((b) => pointInPolygon(local(p), b))).toBe(false)
  })

  it('gives the first drive, the redirect and the walk their own geometry', () => {
    const [first, second] = cinema.scenes.flatMap((scene, i) => (scene.route?.kind === 'driving' ? [legFor(cinema, i)!] : []))
    const walk = legFor(cinema, cinema.scenes.findIndex((scene) => scene.route?.kind === 'walking'))!
    expect(pointInPolygon(local(first!.path.at(-1)!), parkingLayout('demo-faculty-a')!.outline)).toBe(true)
    // The redirect starts where the car stands and ends at KK10, where the walk begins.
    expect(second!.path[0]).toEqual(first!.path.at(-1))
    expect(pointInPolygon(local(second!.path.at(-1)!), parkingLayout('demo-kk10')!.outline)).toBe(true)
    expect(walk.path[0]).toEqual(second!.path.at(-1))
    const door = local(walk.path.at(-1)!)
    const fsktm = geoLandmarks.find((l) => l.id === 'fsktm')!
    expect(Math.min(...fsktm.buildings!.flatMap((b) => b.polygon.map((p) => Math.hypot(p.x - door.x, p.y - door.y))))).toBeLessThan(5)
  })

  it('shows trip figures that match the drawn routes', () => {
    const trips = cinema.trips!
    const close = (shown: number, leg: JourneyLeg) => expect(Math.abs(shown - leg.lengthM)).toBeLessThanOrEqual(10)
    close(trips['demo-faculty-a']!.driveMetres, buildJourney('demo-faculty-a', 'fsktm')!.drive)
    close(trips['demo-faculty-a']!.walkMetres, walkFrom('demo-faculty-a', 'fsktm')!)
    close(trips['demo-kk10']!.driveMetres, driveBetween('demo-faculty-a', 'demo-kk10')!)
    close(trips['demo-kk10']!.walkMetres, walkFrom('demo-kk10', 'fsktm')!)
    close(trips['demo-um-central']!.driveMetres, buildJourney('demo-um-central', 'fsktm')!.drive)
  })

  it('gives the same picture at the same playhead position', () => {
    cinema.scenes.forEach((_, i) => expect(travelAt(cinema, i, 0.4, 50)).toEqual(travelAt(cinema, i, 0.4, 50)))
    const full = cinema.scenes.findIndex((scene) => scene.phone === 'full')
    // Parked at the end of the first drive, and still there while the area is full.
    const parked = travelAt(cinema, full, 0.5, 56).car!
    const end = legFor(cinema, full - 2)!.path.at(-1)!
    expect(Math.hypot(parked.x - end.x, parked.z - end.z)).toBeLessThan(0.01)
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
