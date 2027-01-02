import art from './artGeometry.json' with { type: 'json' }

/**
 * Where the route, pins and frame lie on `hero-phone-campus.webp`, in the
 * pixels of the picture, and where the pins stand on the other landing
 * pictures, in percent. `tools/campus/landing.mjs` works all of it out from the
 * same campus and the same cameras as the pictures.
 */
const { hero, diorama, court } = art
export const HERO_VIEW = { width: hero.width, height: hero.height }
export const HERO_ROUTE = hero.route
export const HERO_POINTS = { start: hero.start, destination: hero.destination, ground: hero.ground, parking: hero.parking }
/** Dashed survey frame on the ground plane around the phone, and the phone itself. */
export const HERO_FRAME = hero.frame
export const HERO_SLAB = hero.slab
/** Turns an arrow that points along x into one that lies on the road and points ahead. */
const [ax, ay, lx, ly] = hero.heading as [number, number, number, number]
const size = 62 / Math.hypot(ax, ay)
export const HERO_HEADING = `matrix(${[ax * size, ay * size, lx * size, ly * size].map((v) => v.toFixed(1)).join(' ')} ${hero.start.x} ${hero.start.y})`
export const DIORAMA_PINS = diorama
export const COURT_BAY = court.bay
