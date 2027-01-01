import type { NavigationSceneId, NavigationSceneSource, NavigationStep } from '../../types/campusMap'
import approach from './geometry/nav-approach.json' with { type: 'json' }
import drive from './geometry/nav-drive.json' with { type: 'json' }
import walk from './geometry/nav-walk.json' with { type: 'json' }

const image = (name: string, alt: string) => ({
  src: `/images/app/${name}.webp`,
  srcSet: `/images/app/${name}-1400.webp 1400w, /images/app/${name}.webp 2400w`,
  width: 2400,
  height: 1500,
  alt,
})
const mark = (pair: number[]) => ({ x: pair[0]!, y: pair[1]! })

/** Illustrative views. They are the same for every trip until routing exists. */
export const navigationScenes: Record<NavigationSceneId, NavigationSceneSource> = {
  drive: { ...drive, image: image('nav-drive', 'Illustrated campus road with the route turning left at the next junction.') },
  approach: {
    ...approach,
    head: undefined,
    image: image('nav-approach', 'Illustrated car park beside the road, with the route leading to a highlighted bay.'),
    marker: { kind: 'parking', point: mark(approach.marks.bay), width: 150 },
  },
  walk: {
    ...walk,
    head: undefined,
    image: image('nav-walk', 'Illustrated tree-lined footpath leading to the entrance of a campus building.'),
    marker: { kind: 'destination', point: mark(walk.marks.door), width: 165 },
  },
}

/** Share of the trip that is left when each step is shown. */
const LEFT = { turn: 0.7, enter: 0.12, path: 0.9, door: 0.2 }

/**
 * Example steps, not directions from a position. Their metres are parts of the
 * same conceptual-map distance that the trip summary shows, so the two agree.
 */
export const drivingSteps = (areaName: string, bayLabel: string | null, tripMetres: number): NavigationStep[] => [
  { manoeuvre: 'left', metres: Math.max(10, tripMetres * (LEFT.turn - LEFT.enter)), text: 'Turn left', detail: `Then keep going towards ${areaName}`, scene: 'drive', remaining: LEFT.turn },
  {
    manoeuvre: 'left',
    metres: Math.max(10, tripMetres * LEFT.enter),
    text: `Enter ${areaName}`,
    detail: bayLabel ? `Bay ${bayLabel} is your chosen space` : 'Take any free space inside',
    scene: 'approach',
    remaining: LEFT.enter,
  },
]

export const walkingSteps = (destinationName: string, tripMetres: number): NavigationStep[] => [
  { manoeuvre: 'straight', metres: Math.max(10, tripMetres * (LEFT.path - LEFT.door)), text: 'Follow the footpath', detail: `Towards ${destinationName}`, scene: 'walk', remaining: LEFT.path },
  { manoeuvre: 'arrive', metres: Math.max(10, tripMetres * LEFT.door), text: 'Entrance ahead', detail: destinationName, scene: 'walk', remaining: LEFT.door },
]
