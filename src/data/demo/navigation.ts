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

export const drivingSteps = (areaName: string, bayLabel: string | null): NavigationStep[] => [
  { manoeuvre: 'left', metres: 120, text: 'Turn left', detail: `Then keep going towards ${areaName}`, scene: 'drive', remaining: 0.7 },
  {
    manoeuvre: 'left',
    metres: 40,
    text: `Enter ${areaName}`,
    detail: bayLabel ? `Bay ${bayLabel} is your chosen space` : 'Take any free space inside',
    scene: 'approach',
    remaining: 0.12,
  },
]

export const walkingSteps = (destinationName: string, metres: number): NavigationStep[] => [
  { manoeuvre: 'straight', metres: Math.max(10, metres * 0.8), text: 'Follow the footpath', detail: `Towards ${destinationName}`, scene: 'walk', remaining: 0.9 },
  { manoeuvre: 'arrive', metres: Math.max(10, metres * 0.2), text: 'Entrance ahead', detail: destinationName, scene: 'walk', remaining: 0.2 },
]
