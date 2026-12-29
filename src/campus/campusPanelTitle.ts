import type { CampusExplorer } from './useCampusExplorer'

/** Heading of the information panel for each view. */
export function campusPanelTitle({ mode, landmark, area }: CampusExplorer) {
  return {
    overview: { title: 'Interactive Campus', eyebrow: undefined },
    landmark: { title: landmark.name, eyebrow: landmark.category },
    parking: { title: area.name, eyebrow: 'Parking area' },
    bay: { title: 'Bays up close', eyebrow: area.name },
    route: { title: `Route to ${landmark.shortName}`, eyebrow: 'From the campus entrance' },
    street: { title: 'Street view', eyebrow: undefined },
    aerial: { title: 'Aerial view', eyebrow: undefined },
  }[mode]
}
