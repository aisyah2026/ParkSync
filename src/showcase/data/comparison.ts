import { campusScene, driveOf, searchRoute } from '../../campus/data/scene'

/**
 * The two trips in the comparison, on the same mapped campus roads. The
 * searching driver tries two full areas first and then ends at the same place
 * as the guided driver. The choice of stops is staged, so the two distances
 * are an example and not a measured saving.
 */
const GOAL = 'demo-kk10'
export const guidedTrip = campusScene.driving[GOAL]!
export const searchTrip = searchRoute.line
export const searchStops = Object.keys(searchRoute.stops)
/** How far into the searching trip each full area is reached, from 0 to 1. */
export const searchStopShares = searchRoute.stops

const round = (metres: number) => Math.round(metres / 10) * 10
export const comparison = { guidedMetres: round(driveOf(GOAL)!.metres), searchMetres: round(searchRoute.metres) }

/** Both cars drive at the same pace, so the longer trip takes longer. */
export const SEARCH_SECONDS = 28
export const GUIDED_SECONDS = (SEARCH_SECONDS * comparison.guidedMetres) / comparison.searchMetres
