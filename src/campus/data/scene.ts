import type { CampusScene, ScenePoint } from '../types'
import world from './geometry/world.json' with { type: 'json' }

const point = (value: number[]) => value as unknown as ScenePoint
const line = (value: number[][]) => value as unknown as ScenePoint[]
const each = <In, Out>(record: Record<string, In>, change: (value: In) => Out) =>
  Object.fromEntries(Object.entries(record).map(([id, value]) => [id, change(value)])) as Record<string, Out>

/**
 * Conceptual campus. Streets, buildings and distances are invented and do not
 * describe Universiti Malaya. Written by `tools/illustrations/campus_views.py`.
 */
export const conceptScene: CampusScene = {
  conceptual: true,
  metresPerUnit: world.metresPerUnit,
  start: point(world.start),
  streets: world.streets.map(line),
  landmarks: each(world.landmarks as Record<string, number[]>, point),
  doors: each(world.doors as Record<string, number[]>, point),
  areas: each(world.areas as Record<string, { centre: number[]; outline: number[][]; gateway: number[] }>, (area) => ({
    centre: point(area.centre), outline: line(area.outline), gateway: point(area.gateway),
  })),
  driving: each(world.driving as Record<string, number[][]>, line),
  walking: each(world.walking as Record<string, number[][]>, line),
  closeUp: {
    gateway: point(world.closeup.gateway),
    sensors: world.closeup.sensors.map((sensor) => point(sensor.at)),
    focusSensor: point(world.closeup.sensors.find((sensor) => sensor.row === 0 && sensor.index === 2)!.at),
    bay: line(world.closeup.bay),
  },
}
