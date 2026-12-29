import type { OverlayId, OverlaySet } from '../types'

export interface OverlayOption {
  id: OverlayId
  label: string
  note?: string
  /** Shows staged figures or events, so the simulated-data notice has to be on screen with it. */
  simulated: boolean
}

/** Everything drawn over the campus. Each part has its own switch in the workspace, presenting and recording mode. */
export const overlayOptions: OverlayOption[] = [
  { id: 'brand', label: 'ParkSync branding', note: 'While presenting and recording', simulated: false },
  { id: 'title', label: 'Scenario title', simulated: true },
  { id: 'caption', label: 'Explanatory captions', simulated: true },
  { id: 'phone', label: 'Smartphone app', simulated: true },
  { id: 'availability', label: 'Parking availability', note: 'Counters and parking markers', simulated: true },
  { id: 'labels', label: 'Landmark labels', simulated: false },
  { id: 'route', label: 'Navigation routes', simulated: true },
  { id: 'sensors', label: 'IoT information', note: 'Sensors, network and events', simulated: true },
  { id: 'industry', label: 'Industry 5.0 explanations', simulated: false },
  { id: 'disclosure', label: 'Simulated-data notice', simulated: false },
]

export const defaultOverlays: OverlaySet = {
  brand: true, title: true, caption: true, phone: true, availability: true, labels: true, route: true, sensors: true, industry: false, disclosure: true,
}

/** The notice cannot be switched off while anything simulated is on screen. */
export const needsDisclosure = (overlays: OverlaySet) => overlayOptions.some((item) => item.simulated && overlays[item.id])
