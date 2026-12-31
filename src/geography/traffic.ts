import { buildJourney, driveBetween, pointAt } from './demoVehicle'
import type { GroundPoint } from './groundShapes'
import { seeded } from './landscape'
import { geoNetwork } from './geographicSelectors'
import { roadRoute, snapToRoad } from './roadRouting'

/**
 * Background cars on roads away from the guided driver. They are scenery: they
 * never enter a parking area and no count depends on them.
 */
export interface TrafficLane { path: GroundPoint[]; lengthM: number; edgeIds: string[]; cars: { start: number; colour: string }[] }

const COLOURS = ['#ffffff', '#c9d3e6', '#ef7f95', '#f4d58a', '#5b6785']
const LANES = 14
/** Metres between two cars, and from the middle of the road. */
const SPACING = 170
const LANE_OFFSET = 1.7

let lanes: TrafficLane[] | null = null

export function trafficLanes(): TrafficLane[] {
  if (lanes) return lanes
  const guided = [buildJourney('demo-faculty-a', 'fsktm')?.drive, buildJourney('demo-kk10', 'fsktm')?.drive, driveBetween('demo-faculty-a', 'demo-kk10')]
  const used = new Set(guided.flatMap((leg) => leg?.edgeIds ?? []))
  const ends = geoNetwork.edges.filter((e) => e.category === 'primary-road' || e.category === 'secondary-road').map((e) => e.geometry[0]!)
  const random = seeded(2027)
  const pick = () => snapToRoad(ends[Math.floor(random() * ends.length)]!)
  lanes = []
  for (let tries = 0; tries < 160 && lanes.length < LANES; tries++) {
    const [a, b] = [pick(), pick()]
    const route = a && b && roadRoute(a, b)
    if (!route || route.lengthM < 300 || route.lengthM > 1800 || route.edgeIds.some((id) => used.has(id))) continue
    route.edgeIds.forEach((id) => used.add(id))
    const count = Math.max(1, Math.floor(route.lengthM / SPACING))
    lanes.push({
      path: route.path.map((p) => ({ x: p.x, z: -p.y })),
      lengthM: route.lengthM,
      edgeIds: route.edgeIds,
      cars: Array.from({ length: count }, (_, i) => ({ start: (i + random() * 0.4) * (route.lengthM / count), colour: COLOURS[Math.floor(random() * COLOURS.length)]! })),
    })
  }
  return lanes
}

/** A car of a lane at a moment. It keeps left, and grows in and shrinks out at the ends. */
export function trafficCar(lane: TrafficLane, start: number, time: number, speed = 15) {
  const along = (((start + time * speed) % lane.lengthM) + lane.lengthM) % lane.lengthM
  const at = pointAt(lane.path, along / lane.lengthM)
  const heading = (at.heading * Math.PI) / 180
  return {
    x: at.x + Math.sin(heading) * LANE_OFFSET,
    z: at.z - Math.cos(heading) * LANE_OFFSET,
    heading: at.heading,
    scale: Math.min(1, along / 12, (lane.lengthM - along) / 12),
  }
}
