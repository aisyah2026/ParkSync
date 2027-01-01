import { project } from '../projection'
import type { ScenePoint, Viewpoint } from '../types'

/** Pixel size of the vehicle pictures seen from above. The front points up. */
const PICTURE = { width: 160, height: 347 }
/** Real size in scene units of 13 metres, and the size on wide views before `symbol` enlarges it. */
const CAR = { near: { length: 0.35, width: 0.15 }, wide: { length: 0.86, width: 0.4 } }
/** Malaysia drives on the left. */
const LANE = { near: 0.13, wide: 0.26 }

/** Lays a picture of a car flat on the road at a scene position. Null when it would be out of shot. */
export function vehicleMatrix(view: Viewpoint, [x, y]: ScenePoint, dx: number, dy: number, lane = view.wide ? LANE.wide : LANE.near) {
  const size = view.wide ? { length: CAR.wide.length * view.symbol, width: CAR.wide.width * view.symbol } : CAR.near
  const cx = x - dy * lane * view.symbol
  const cy = y + dx * lane * view.symbol
  const z = 0.16
  const at = project(view, [cx, cy, z])
  const ahead = project(view, [cx + dx * 0.4, cy + dy * 0.4, z])
  const right = project(view, [cx + dy * 0.4, cy - dx * 0.4, z])
  if (!at || !ahead || !right) return null
  if (at.x < -80 || at.y < -80 || at.x > view.width + 80 || at.y > view.height + 80) return null
  const fx = ((ahead.x - at.x) / 0.4) * (size.length / PICTURE.height)
  const fy = ((ahead.y - at.y) / 0.4) * (size.length / PICTURE.height)
  const rx = ((right.x - at.x) / 0.4) * (size.width / PICTURE.width)
  const ry = ((right.y - at.y) / 0.4) * (size.width / PICTURE.width)
  return `matrix(${rx.toFixed(4)} ${ry.toFixed(4)} ${(-fx).toFixed(4)} ${(-fy).toFixed(4)} ${at.x.toFixed(1)} ${at.y.toFixed(1)})`
}

export const vehiclePicture = { x: -PICTURE.width / 2, y: -PICTURE.height / 2, ...PICTURE, preserveAspectRatio: 'none' }
