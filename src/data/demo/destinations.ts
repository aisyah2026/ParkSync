import type { CampusDestination } from '../../types/parkingView'

/** The nine planned destinations. Names and positions are real. */
export const destinations: CampusDestination[] = [
  { id: 'chancellery', name: 'UM Chancellery', shortName: 'Chancellery', category: 'Administration', keywords: ['canseleri', 'admin'] },
  { id: 'dtc', name: 'Dewan Tunku Canselor', shortName: 'DTC', category: 'Hall', keywords: ['dtc', 'hall', 'convocation'] },
  { id: 'umcentral', name: 'UM Central', shortName: 'UM Central', category: 'Student hub', keywords: ['central', 'student', 'food'] },
  { id: 'fsktm', name: 'Faculty of Computer Science and Information Technology', shortName: 'FSKTM', category: 'Faculty', keywords: ['fsktm', 'fcsit', 'computer', 'it'] },
  { id: 'kk10', name: 'Kolej Kediaman Kesepuluh', shortName: 'KK10', category: 'Residential college', keywords: ['kk10', '10th college', 'tenth'] },
  { id: 'kk2', name: 'Kolej Kediaman Kedua', shortName: 'KK2', category: 'Residential college', keywords: ['kk2', '2nd college', 'second'] },
  { id: 'ppum', name: 'Pusat Perubatan Universiti Malaya (PPUM)', shortName: 'PPUM', category: 'Hospital', keywords: ['ppum', 'ummc', 'hospital', 'medical'] },
  { id: 'sports', name: 'UM Sports Centre', shortName: 'Sports Centre', category: 'Sports', keywords: ['sukan', 'gym', 'track', 'stadium'] },
  { id: 'law', name: 'Faculty of Law', shortName: 'Law', category: 'Faculty', keywords: ['undang', 'law', 'legal'] },
]

export const findDestination = (id: string | undefined) => destinations.find((item) => item.id === id)

export function searchDestinations(query: string) {
  const text = query.trim().toLowerCase()
  if (!text) return destinations
  return destinations.filter((item) =>
    [item.name, item.shortName, item.category, ...item.keywords].some((term) => term.toLowerCase().includes(text)),
  )
}

/** Miniature of a destination, rendered from the 3D campus. */
export const destinationImage = (id: string) => ({
  src: `/images/app/place-${id}.webp`, srcSet: `/images/app/place-${id}-560.webp 560w, /images/app/place-${id}.webp 1100w`, width: 1100, height: 777,
})
