import { Aperture, Box, Building2, CarFront, Clapperboard, Plane, Radio, Scan, SquareParking, type LucideIcon } from 'lucide-react'
import { areaView, landmarkView, viewpoint, viewpoints } from '../../campus/data/viewpoints'
import type { Viewpoint } from '../../campus/types'
import type { CameraPresetId, CameraShot, Scenario } from '../types'

export interface CameraPreset {
  id: CameraPresetId
  label: string
  Icon: LucideIcon
  /** What the focus target means for this preset. */
  target?: 'landmark' | 'area'
  thumb: string
}

export const cameraPresets: CameraPreset[] = [
  { id: 'aerial', label: 'Campus aerial overview', Icon: Plane, thumb: 'overview' },
  { id: 'isometric', label: 'Isometric campus overview', Icon: Box, thumb: 'isometric' },
  { id: 'landmark', label: 'Landmark orbit', Icon: Building2, target: 'landmark', thumb: 'landmark-fsktm' },
  { id: 'area', label: 'Parking area close-up', Icon: SquareParking, target: 'area', thumb: 'area-faculty-a' },
  { id: 'follow', label: 'Vehicle follow', Icon: CarFront, thumb: 'follow' },
  { id: 'street', label: 'Street-level navigation', Icon: Aperture, thumb: 'street' },
  { id: 'bay', label: 'Individual bay close-up', Icon: Scan, thumb: 'bay' },
  { id: 'sensor', label: 'IoT sensor close-up', Icon: Radio, thumb: 'sensor' },
  { id: 'flythrough', label: 'Cinematic flythrough', Icon: Clapperboard, target: 'landmark', thumb: 'aerial' },
]

/** Seconds on each still of the flythrough preview. */
const FLY_STEP = 5

/**
 * Finds the rendered still for a shot. Phase 8 replaces this with camera moves:
 * the preset ids, targets and transition length stay as they are.
 */
export function shotView(shot: CameraShot, scenario: Scenario, occupied: boolean, seconds: number, isCrowded: (areaId: string) => boolean = () => false): Viewpoint {
  switch (shot.preset) {
    case 'aerial': return viewpoint('overview')
    case 'isometric': return viewpoint('isometric')
    case 'landmark': return viewpoint(landmarkView(shot.target ?? scenario.destinationId))
    case 'area': {
      const area = shot.target ?? scenario.areaId
      const crowded = `${areaView(area)}-full`
      return viewpoint(isCrowded(area) && crowded in viewpoints ? crowded : areaView(area))
    }
    case 'sensor': return viewpoint(occupied ? 'sensor-car' : 'sensor')
    case 'bay': return viewpoint(occupied ? 'bay-car' : 'bay')
    case 'flythrough': {
      const target = shot.target ?? scenario.destinationId
      const steps = ['aerial', 'overview', 'follow', landmarkView(target), 'street']
      return viewpoint(steps[Math.floor(Math.max(0, seconds) / FLY_STEP) % steps.length]!)
    }
    default: return viewpoint(shot.preset)
  }
}
