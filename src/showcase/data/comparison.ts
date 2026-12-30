import { conceptScene as scene } from '../../campus/data/scene'
import { lineMetres } from '../../campus/projection'
import type { ScenePoint } from '../../campus/types'

/**
 * The two trips in the comparison. The searching driver tries full areas first
 * and then ends at the same place as the guided driver. Both lines are drawn by
 * hand on the conceptual campus, so the distances only describe this drawing.
 */
const there = (id: string) => scene.driving[id]!
const same = (a: ScenePoint | undefined, b: ScenePoint | undefined) => a !== undefined && b !== undefined && a[0] === b[0] && a[1] === b[1]

/** Drives to each area in turn, going back only as far as the road to the next one. */
function visit(...ids: string[]) {
  const line: ScenePoint[] = []
  let last: ScenePoint[] = []
  for (const id of ids) {
    const next = there(id)
    let shared = 0
    while (same(last[shared], next[shared])) shared += 1
    if (last.length) line.push(...last.slice(shared - 1, -1).reverse())
    line.push(...next.slice(shared))
    last = next
  }
  return line
}

export const guidedTrip = there('demo-um-central')
export const searchStops = ['demo-chancellery-court', 'demo-faculty-a']
export const searchTrip = visit(...searchStops, 'demo-um-central')

/** How far into the searching trip each full area is reached, from 0 to 1. */
export const searchStopShares: Record<string, number> = Object.fromEntries(
  searchStops.map((id) => {
    const stop = searchTrip.findIndex((point) => same(point, there(id).at(-1)))
    return [id, lineMetres(scene, searchTrip.slice(0, stop + 1)) / lineMetres(scene, searchTrip)]
  }),
)

const round = (metres: number) => Math.round(metres / 10) * 10
export const comparison = {
  guidedMetres: round(lineMetres(scene, guidedTrip)),
  searchMetres: round(lineMetres(scene, searchTrip)),
}
