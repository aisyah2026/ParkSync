import type { CampusAtlas, AtlasDrive, AtlasWalk } from '../../geography/campusAtlas'
import type { CampusScene, ScenePoint } from '../types'
import world from './geometry/world.json' with { type: 'json' }

const point = (value: number[]) => value as unknown as ScenePoint
const line = (value: number[][]) => value as unknown as ScenePoint[]
const each = <In, Out>(record: Record<string, In>, change: (value: In) => Out) =>
  Object.fromEntries(Object.entries(record).map(([id, value]) => [id, change(value)])) as Record<string, Out>

/**
 * The light UM campus: places, outlines and routes worked out from the same
 * mapped data as the 3D campus. Written by `tools/campus/build.mjs`.
 */
const atlas = world as unknown as CampusAtlas

/** Key of the route to an area from the place where the driver hears that Faculty zone A is full. */
export function detourTo(areaId: string) { return `${areaId}@detour` }

export const campusScene: CampusScene = {
  metresPerUnit: atlas.metresPerUnit,
  start: point(atlas.start),
  streets: atlas.streets.map(line),
  oneWay: atlas.oneWay,
  landmarks: each(atlas.landmarks, point),
  doors: each(atlas.doors, point),
  areas: each(atlas.areas, (area) => ({ centre: point(area.centre), outline: line(area.outline), gateway: point(area.gateway) })),
  driving: { ...each(atlas.driving, (drive) => line(drive.line)), ...Object.fromEntries(Object.entries(atlas.detours).map(([id, drive]) => [detourTo(id), line(drive.line)])) },
  walking: each({ ...atlas.walking, ...atlas.distant }, (walk) => line(walk.line)),
  closeUp: {
    gateway: point(atlas.closeup.gateway),
    sensors: atlas.closeup.sensors.map((sensor) => point(sensor.at)),
    focusSensor: point(atlas.closeup.sensors[atlas.closeup.focus]!.at),
    bay: line(atlas.closeup.bay),
  },
}

/** Parking areas around each destination, nearest walk first. */
export const nearestAreas: Record<string, string[]> = atlas.nearby

/** Lengths, turns and pictures of the illustrative routes. Every screen reads its distances here. */
export const driveOf = (areaId: string): AtlasDrive | undefined => atlas.driving[areaId] ?? atlas.detours[areaId.replace('@detour', '')]
export const walkOf = (destinationId: string, areaId: string): AtlasWalk | undefined => atlas.walking[`${destinationId}|${areaId}`] ?? atlas.distant[`${destinationId}|${areaId}`]
/** The trip of a driver who searches by eye, for the comparison in Director Mode. */
export const searchRoute = { line: line(atlas.search.line), metres: atlas.search.metres, stops: atlas.search.stops }

/** Every route and street position once, in the order that `tools/campus/render.mjs` counts them. */
export const routePositions = (): string[] =>
  [...new Set([atlas.streets, Object.values(atlas.driving).map((d) => d.line), Object.values(atlas.walking).map((w) => w.line), [atlas.search.line], Object.values(atlas.detours).map((d) => d.line)].flat(2).map((p) => p.join(',')))]
