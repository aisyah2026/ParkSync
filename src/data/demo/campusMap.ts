import { campusScene, driveOf, walkOf } from '../../campus/data/scene'
import { viewpoint } from '../../campus/data/viewpoints'
import { project, projectLine } from '../../campus/projection'
import type { ScenePoint } from '../../campus/types'
import type { CampusMapSource, MapPoint, MapRoute } from '../../types/campusMap'

/**
 * The map of the driver app: the picture of the UM campus seen from above, and
 * every marker and route projected with the camera that the picture was
 * rendered with. Nothing on it is placed by hand.
 */
const view = viewpoint('isometric')
const point = (at: ScenePoint): MapPoint => { const p = project(view, [at[0], at[1]])!; return { x: p.x, y: p.y } }
const each = <In, Out>(record: Record<string, In>, change: (value: In, key: string) => Out) =>
  Object.fromEntries(Object.entries(record).map(([key, value]) => [key, change(value, key)])) as Record<string, Out>
const route = (line: ScenePoint[], metres: number): MapRoute => ({ path: projectLine(view, line), line: line.map(point), metres })

export const campusMap: CampusMapSource = {
  id: 'um',
  image: { src: view.image.src, srcSet: view.image.srcSet, width: view.width, height: view.height, alt: view.image.alt },
  currentLocation: point(campusScene.start),
  landmarks: each(campusScene.landmarks, point),
  parking: each(campusScene.areas, (area) => point(area.centre)),
  driving: each(campusScene.driving, (line, id) => route(line, driveOf(id)!.metres)),
  walking: each(campusScene.walking, (line, key) => { const [place, area] = key.split('|') as [string, string]; return route(line, walkOf(place, area)!.metres) }),
}
