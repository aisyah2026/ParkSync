import { describe, expect, it } from 'vitest'
import { buildingModel, hubModel } from '../architecture'
import { evenPoints, type GroundPoint } from '../groundShapes'
import { roadMarks, treeSpecs } from '../landscape'
import { parkedCars } from '../parkedCars'
import { buildingMeshSpecs, parkingMeshSpecs, roadMeshSpecs, UM_CENTRAL_HUB } from '../scene3d'
import { fitRectangle, outward, rectangle, SolidMesh } from '../solidMesh'

const inside = (p: GroundPoint, o: GroundPoint[]) => o.reduce((hit, a, i) => {
  const b = o[(i + 1) % o.length]!
  return a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x ? !hit : hit
}, false)
const buildings = buildingMeshSpecs()
const parking = parkingMeshSpecs()

describe('trees and road markings', () => {
  const trees = treeSpecs()
  it('are the same on every visit', () => expect(treeSpecs()).toEqual(trees))
  it('keep trees off buildings, parking and the UM Central shelters', () => {
    const hub = rectangle(UM_CENTRAL_HUB.at, UM_CENTRAL_HUB.u, UM_CENTRAL_HUB.length, UM_CENTRAL_HUB.rows * 13)
    const taken = [...buildings.map((b) => b.polygon), ...parking.map((p) => p.boundary), hub]
    expect(trees.length).toBeGreaterThan(1000)
    expect(trees.filter((t) => taken.some((o) => inside(t, o)))).toEqual([])
  })
  it('draw marks', () => expect(roadMarks().dashes.length).toBeGreaterThan(500))
})

describe('parked cars', () => {
  it('follow the simulated count in all 13 facilities', () => {
    expect(parking).toHaveLength(13)
    for (const spec of parking) {
      expect(parkedCars(spec, 0, 100)).toHaveLength(0)
      expect(parkedCars(spec, 100, 100)).toHaveLength(spec.spots.length)
      let last = 0
      for (let n = 0; n <= 100; n += 10) {
        const cars = parkedCars(spec, n, 100)
        expect(cars.length).toBeGreaterThanOrEqual(last)
        last = cars.length
      }
    }
  })
})

describe('building models', () => {
  it('stand on their mapped footprints with finite geometry', () => {
    for (const spec of buildings) {
      const box = buildingModel(spec).walls.build()
      box.computeBoundingBox()
      const { min, max } = box.boundingBox!
      expect([min.x, min.y, min.z, max.x, max.y, max.z].every(Number.isFinite), spec.key).toBe(true)
      expect(min.y).toBeGreaterThanOrEqual(0)
      const xs = spec.polygon.map((p) => p.x)
      // Entrances and eaves may reach a few metres past the footprint.
      expect(min.x, spec.key).toBeGreaterThan(Math.min(...xs) - 9)
      expect(max.x, spec.key).toBeLessThan(Math.max(...xs) + 9)
    }
  })
  it('face outwards on walls and upwards on curved roofs', () => {
    const at = { x: 0, z: 0 }
    const u = { x: 0.6, z: 0.8 }
    for (const mesh of [new SolidMesh().box(at, u, 10, 6, 0, 4, '#fff'), new SolidMesh().hip(at, u, 10, 6, 0, 3, '#fff'), new SolidMesh().vault(at, u, 10, 6, 0, 3, '#fff', '#fff')]) {
      const g = mesh.build()
      const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')]
      // The centre of each solid lies behind every face.
      for (let i = 0; i < p.count; i += 3) expect(p.getX(i) * n.getX(i) + (p.getY(i) - 1) * n.getY(i) + p.getZ(i) * n.getZ(i)).toBeGreaterThan(-1e-6)
    }
  })
  it('fits a rectangle to a turned footprint', () => {
    const fit = fitRectangle(outward(rectangle({ x: 5, z: 9 }, { x: 0.6, z: 0.8 }, 40, 12)))
    expect(fit.length).toBeCloseTo(40, 3)
    expect(fit.width).toBeCloseTo(12, 3)
    expect(fit.fill).toBeCloseTo(1, 3)
  })
  it('keep the UM Central shelters clear of mapped roads', () => {
    const plinth = rectangle(UM_CENTRAL_HUB.at, UM_CENTRAL_HUB.u, UM_CENTRAL_HUB.length + 10, UM_CENTRAL_HUB.rows * 13 + 4)
    expect(roadMeshSpecs().flatMap((r) => evenPoints(r.path, 2)).filter((p) => inside(p, plinth))).toEqual([])
    expect(hubModel(UM_CENTRAL_HUB).walls.empty).toBe(false)
  })
})
