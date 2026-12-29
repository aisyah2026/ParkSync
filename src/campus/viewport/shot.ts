import type { MapPoint } from '../../types/campusMap'
import type { Viewpoint } from '../types'

/** What an overlay needs to draw itself over one camera view. */
export interface Shot {
  view: Viewpoint
  /** Screen pixels for each picture pixel. Divide by it for sizes that ignore zoom. */
  scale: number
  /** The part of the picture that no panel covers, in picture pixels. */
  clear: { left: number; top: number; right: number; bottom: number }
}

export interface CameraHandle {
  zoomIn: () => void
  zoomOut: () => void
  refit: () => void
}

export const shotCentre = ({ clear }: Shot): MapPoint => ({ x: (clear.left + clear.right) / 2, y: (clear.top + clear.bottom) / 2 })
