import type { GroundPoint } from './groundShapes'
import { seeded } from './landscape'
import type { ParkingMeshSpec } from './scene3d'

export interface ParkedCar extends GroundPoint { heading: number; colour: string }

/** Common car colours. The guided car's blue is left out, so it stays easy to find. */
const COLOURS = ['#ffffff', '#f4f6fa', '#c9d2e0', '#aab4c6', '#4a5672', '#38425c', '#e8557a']

/** Places in the order they fill. The space of the guided car comes last. */
function order(spec: ParkingMeshSpec): { corners: GroundPoint[]; rank: number; index: number }[] {
  const rand = seeded(spec.facilityId.length * 97 + spec.facilityId.charCodeAt(5) * 13)
  return spec.spots.map((corners, index) => ({ corners, rank: index === spec.arrivalSpot ? 2 : rand(), index })).sort((a, b) => a.rank - b.rank)
}

/**
 * Cars for an area, as a share of the places drawn. The simulated count
 * decides how many there are. Which place holds a car is illustrative and says
 * nothing about a single bay.
 */
export function parkedCars(spec: ParkingMeshSpec, occupied: number, total: number): ParkedCar[] {
  const share = total > 0 ? Math.min(1, Math.max(0, occupied / total)) : 0
  const count = Math.max(share > 0 ? 1 : 0, Math.floor(spec.spots.length * share))
  const rand = seeded(spec.spots.length * 31 + 7)
  const looks = spec.spots.map(() => ({ colour: COLOURS[Math.floor(rand() * COLOURS.length)]!, flip: rand() < 0.35 }))
  return order(spec).slice(0, spec.spots.length ? count : 0).map(({ corners: [a, b, c, d], index }) => ({
    x: (a!.x + b!.x + c!.x + d!.x) / 4,
    z: (a!.z + b!.z + c!.z + d!.z) / 4,
    heading: (Math.atan2(d!.z - a!.z, d!.x - a!.x) * 180) / Math.PI + (looks[index]!.flip ? 180 : 0),
    colour: looks[index]!.colour,
  }))
}
