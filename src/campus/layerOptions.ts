import { Building2, CarFront, Footprints, Gauge, Radio, Route, SquareParking, Trees, Wifi, type LucideIcon } from 'lucide-react'
import type { CampusLayerId, CampusLayers } from './types'

export interface LayerOption {
  id: CampusLayerId
  label: string
  note: string
  Icon: LucideIcon
}

/** Order and wording of the layer switches. The ids stay the same when a live 3D scene reads them. */
export const layerOptions: LayerOption[] = [
  { id: 'labels', label: 'Building labels', note: 'Names of the nine landmarks', Icon: Building2 },
  { id: 'parking', label: 'Parking availability', note: 'Free spaces at each area', Icon: SquareParking },
  { id: 'occupancy', label: 'Parking occupancy', note: 'Colours the ground by how full it is', Icon: Gauge },
  { id: 'vehicles', label: 'Vehicle movement', note: 'Looping cars, for illustration', Icon: CarFront },
  { id: 'driving', label: 'Driving routes', note: 'Shown in the route view', Icon: Route },
  { id: 'walking', label: 'Walking routes', note: 'Shown in the route view', Icon: Footprints },
  { id: 'sensors', label: 'IoT sensors', note: 'One sensor group per area', Icon: Radio },
  { id: 'connectivity', label: 'Sensor connectivity', note: 'Links to the network hub', Icon: Wifi },
  { id: 'landscaping', label: 'Campus landscaping', note: 'Trees and planting, overview only', Icon: Trees },
]

export const defaultLayers: CampusLayers = {
  labels: true, parking: true, occupancy: false, vehicles: true, driving: true, walking: true, sensors: false, connectivity: false, landscaping: true,
}
