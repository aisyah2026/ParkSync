import type { OverlayId } from '../types'

/** Parts of the picture that can stay on in presenting and recording mode. */
export const overlayOptions: { id: OverlayId; label: string }[] = [
  { id: 'brand', label: 'ParkSync branding' },
  { id: 'title', label: 'Scenario title and caption' },
  { id: 'availability', label: 'Parking availability' },
  { id: 'sensors', label: 'Sensor and parking events' },
  { id: 'route', label: 'Route information' },
  { id: 'industry', label: 'Industry 5.0 explanations' },
  { id: 'disclosure', label: 'Simulated-data notice' },
]
