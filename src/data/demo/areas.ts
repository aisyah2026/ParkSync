import type { ParkingPermission, ParkingZone, VehicleType } from '../../types'
import type { ParkingArea } from '../../types/parkingView'
import { demoZones } from '../demoZones'
import { buildLayout } from './bayLayouts'
import { forecast, typicalDay } from './predictions'

/**
 * Demonstration parking areas. Every capacity, permission and reading is
 * invented. The first four are the areas already shown on the landing page and
 * keep the same figures. The simulation engine (Part 6B) replaces this file.
 */
type AreaSpec = Omit<ParkingZone, 'hasBayLevelData'> & {
  vehicleTypes: VehicleType[]
  updatedMinutesAgo: number
  accessNote: string
  /** Free spaces gained or lost over the next hour, for the forecast preview. */
  trendPerHour: number
}

const landing = (id: string) => demoZones.find((zone) => zone.id === id)!
const car: VehicleType[] = ['car']
const motorcycle: VehicleType[] = ['motorcycle']
const both: VehicleType[] = ['car', 'motorcycle']
const everyone = 'Open to students, staff and visitors.'
const members: ParkingPermission[] = ['student', 'staff']
const memberNote = 'For students and staff. Visitors need a different area.'

const specs: AreaSpec[] = [
  { ...landing('demo-faculty-a'), vehicleTypes: car, updatedMinutesAgo: 1, accessNote: everyone, trendPerHour: -14 },
  { ...landing('demo-um-central'), name: 'UM Central lot', vehicleTypes: both, updatedMinutesAgo: 2, accessNote: everyone, trendPerHour: -22 },
  { ...landing('demo-dtc-loop'), vehicleTypes: car, updatedMinutesAgo: 1, accessNote: everyone, trendPerHour: -9 },
  { ...landing('demo-kk10'), vehicleTypes: car, updatedMinutesAgo: 3, accessNote: everyone, trendPerHour: 6 },
  { id: 'demo-chancellery-court', name: 'Chancellery court', kind: 'faculty', totalBays: 40, occupiedBays: 22, status: 'available', permissions: ['staff', 'visitor'], vehicleTypes: car, updatedMinutesAgo: 2, accessNote: 'For staff and visitors. Students need a different area.', trendPerHour: -5 },
  { id: 'demo-law', name: 'Law faculty bays', kind: 'faculty', totalBays: 36, occupiedBays: 36, status: 'occupied', permissions: members, vehicleTypes: car, updatedMinutesAgo: 1, accessNote: memberNote, trendPerHour: 4 },
  { id: 'demo-kk2', name: 'KK2 court', kind: 'residential-college', totalBays: 40, occupiedBays: 25, status: 'available', permissions: members, vehicleTypes: car, updatedMinutesAgo: 2, accessNote: memberNote, trendPerHour: 5 },
  { id: 'demo-ppum', name: 'PPUM visitor lot', kind: 'outdoor-lot', totalBays: 160, occupiedBays: 131, status: 'available', permissions: ['staff', 'visitor'], vehicleTypes: car, updatedMinutesAgo: 1, accessNote: 'Shown for staff and visitors. The hospital may set separate access rules.', trendPerHour: -16 },
  { id: 'demo-sports', name: 'Sports Centre lot', kind: 'outdoor-lot', totalBays: 90, occupiedBays: 38, status: 'available', permissions: ['any'], vehicleTypes: both, updatedMinutesAgo: 4, accessNote: everyone, trendPerHour: -6 },
  { id: 'demo-lakeside', name: 'Lakeside roadside', kind: 'roadside', totalBays: 28, occupiedBays: 17, status: 'unverified', permissions: ['any'], vehicleTypes: car, updatedMinutesAgo: 46, accessNote: everyone, trendPerHour: 0 },
  { id: 'demo-moto-central', name: 'Central motorcycle shelter', kind: 'motorcycle', totalBays: 48, occupiedBays: 27, status: 'available', permissions: members, vehicleTypes: motorcycle, updatedMinutesAgo: 2, accessNote: memberNote, trendPerHour: -8 },
  { id: 'demo-moto-fsktm', name: 'FSKTM motorcycle shelter', kind: 'motorcycle', totalBays: 36, occupiedBays: 24, status: 'available', permissions: members, vehicleTypes: motorcycle, updatedMinutesAgo: 1, accessNote: memberNote, trendPerHour: -5 },
  { id: 'demo-moto-north', name: 'North motorcycle shelter', kind: 'motorcycle', totalBays: 24, occupiedBays: 13, status: 'available', permissions: members, vehicleTypes: motorcycle, updatedMinutesAgo: 3, accessNote: memberNote, trendPerHour: 2 },
]

export const demoAreas: ParkingArea[] = specs.map(({ trendPerHour, ...zone }) => {
  const base = { ...zone, hasBayLevelData: false }
  const layout = buildLayout(base, zone.vehicleTypes)
  return {
    ...base,
    hasBayLevelData: Boolean(layout),
    layout,
    image: {
      src: `/images/app/area-${zone.id.replace('demo-', '')}.webp`,
      srcSet: `/images/app/area-${zone.id.replace('demo-', '')}-560.webp 560w, /images/app/area-${zone.id.replace('demo-', '')}.webp 1100w`,
      width: 1100,
      height: 777,
    },
    typicalDay: typicalDay(zone.kind),
    forecast: forecast(zone.totalBays - zone.occupiedBays, zone.totalBays, trendPerHour),
  }
})

/** The same area with another count. The bay layout follows the figure. */
export function withOccupied(area: ParkingArea, occupiedBays: number): ParkingArea {
  const count = Math.min(area.totalBays, Math.max(0, Math.round(occupiedBays)))
  const zone: ParkingArea = { ...area, occupiedBays: count, status: count === area.totalBays ? 'occupied' : 'available', updatedMinutesAgo: 0 }
  return { ...zone, layout: buildLayout(zone, area.vehicleTypes) }
}

/** The same area after it fills up or its readings stop. Used by the design previews only. */
export function withPreview(area: ParkingArea, change: 'full' | 'unverified'): ParkingArea {
  const zone: ParkingArea =
    change === 'full'
      ? { ...area, occupiedBays: area.totalBays, status: 'occupied', updatedMinutesAgo: 0 }
      : { ...area, status: 'unverified', updatedMinutesAgo: 18 }
  return { ...zone, layout: buildLayout(zone, area.vehicleTypes), forecast: change === 'full' ? forecast(0, area.totalBays, 5) : area.forecast }
}
