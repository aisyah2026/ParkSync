import type { ParkingPermission, ParkingZone, ParkingZoneKind, UserRole, VehicleType } from '../types'

export type AvailabilityLevel = 'available' | 'filling' | 'busy' | 'full' | 'unverified'

export const kindLabel: Record<ParkingZoneKind, string> = {
  faculty: 'Faculty parking',
  'outdoor-lot': 'Outdoor lot',
  roadside: 'Roadside bays',
  'residential-college': 'Residential college',
  motorcycle: 'Motorcycle parking',
}

export const roleLabel: Record<UserRole, string> = {
  student: 'Student',
  staff: 'Staff',
  visitor: 'Visitor',
}

export const vehicleLabel: Record<VehicleType, string> = { car: 'Car', motorcycle: 'Motorcycle' }

export const freeSpaces = (zone: ParkingZone) => Math.max(0, zone.totalBays - zone.occupiedBays)

/** One rule for every badge, marker and meter in the product. */
export function availabilityLevel(zone: ParkingZone): AvailabilityLevel {
  if (zone.status === 'unverified' || zone.status === 'unknown') return 'unverified'
  const free = freeSpaces(zone)
  if (free === 0) return 'full'
  const ratio = free / zone.totalBays
  if (ratio >= 0.4) return 'available'
  if (ratio >= 0.25) return 'filling'
  return 'busy'
}

/** True when a driver can expect to find a space there now. */
export const hasSpace = (zone: ParkingZone) => !['full', 'unverified'].includes(availabilityLevel(zone))

export function permits(permissions: ParkingPermission[], role: UserRole) {
  return permissions.includes('any') || permissions.includes(role)
}

export function permissionText(permissions: ParkingPermission[]) {
  if (permissions.includes('any')) return 'Students, staff and visitors'
  const names = (['student', 'staff', 'visitor'] as const)
    .filter((role) => permissions.includes(role))
    .map((role) => ({ student: 'students', staff: 'staff', visitor: 'visitors' })[role])
  const text = names.join(' and ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function formatDistance(metres: number) {
  return metres >= 1000 ? `${(metres / 1000).toFixed(1)} km` : `${Math.round(metres / 10) * 10} m`
}

/** Minutes after midnight as a clock time, such as "10:20 AM". */
export function formatClock(minutes: number) {
  const hour = Math.floor(minutes / 60) % 24
  const suffix = hour >= 12 ? 'PM' : 'AM'
  return `${hour % 12 || 12}:${String(Math.floor(minutes % 60)).padStart(2, '0')} ${suffix}`
}
