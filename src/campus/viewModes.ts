import { Building2, Clapperboard, Footprints, Map, Route, Scan, SquareParking, type LucideIcon } from 'lucide-react'
import type { CampusViewMode } from './types'

export const viewModes: { id: CampusViewMode; label: string; Icon: LucideIcon }[] = [
  { id: 'overview', label: 'Overview', Icon: Map },
  { id: 'landmark', label: 'Landmark', Icon: Building2 },
  { id: 'parking', label: 'Parking', Icon: SquareParking },
  { id: 'bay', label: 'Bay', Icon: Scan },
  { id: 'route', label: 'Route', Icon: Route },
  { id: 'street', label: 'Street', Icon: Footprints },
  { id: 'aerial', label: 'Aerial', Icon: Clapperboard },
]
