import type { ParkingArea } from '../../types/parkingView'
import { availabilityLevel } from '../../utils/availability'
import { availabilityStyle } from '../../app/components/parking/availabilityStyle'
import { projectShape } from '../projection'
import type { CampusScene, Viewpoint } from '../types'

interface AreaLayerProps {
  scene: CampusScene
  view: Viewpoint
  scale: number
  areas: ParkingArea[]
  focusId?: string | null
}

/** Tints the ground of each parking area by how full it is. Unverified areas get a dashed edge. */
export function AreaLayer({ scene, view, scale, areas, focusId }: AreaLayerProps) {
  return areas.map((area) => {
    const place = scene.areas[area.id]
    const shape = place && projectShape(view, place.outline)
    if (!shape) return null
    const level = availabilityLevel(area)
    const { color } = availabilityStyle[level]
    const focused = area.id === focusId
    return (
      <path
        key={area.id}
        d={shape}
        fill={color}
        stroke={focused ? '#fff' : color}
        strokeWidth={(focused ? 4 : 2.5) / scale}
        strokeLinejoin="round"
        strokeDasharray={level === 'unverified' ? `${8 / scale} ${6 / scale}` : undefined}
        style={{ fillOpacity: level === 'unverified' ? 0.3 : view.wide ? 0.5 : 0.13, transition: 'fill 600ms, stroke 600ms' }}
      />
    )
  })
}
