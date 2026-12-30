import type { ParkingZone } from '../types'

/**
 * Placeholder zones for the landing page preview. Every figure is invented for
 * demonstration and does not describe a real Universiti Malaya car park. The
 * simulation engine (Part 6B) replaces this file as the data source.
 */
export const demoZones: readonly [ParkingZone, ...ParkingZone[]] = [
  {
    id: 'demo-faculty-a',
    name: 'Faculty zone A',
    kind: 'faculty',
    totalBays: 80,
    occupiedBays: 36,
    status: 'available',
    permissions: ['any'],
    hasBayLevelData: false,
  },
  {
    id: 'demo-um-central',
    name: 'UM Central',
    kind: 'outdoor-lot',
    totalBays: 120,
    occupiedBays: 68,
    status: 'available',
    permissions: ['any'],
    hasBayLevelData: false,
  },
  {
    id: 'demo-dtc-loop',
    name: 'DTC loop',
    kind: 'roadside',
    totalBays: 70,
    occupiedBays: 50,
    status: 'available',
    permissions: ['any'],
    hasBayLevelData: false,
  },
  {
    id: 'demo-kk10',
    name: 'KK10 bays',
    kind: 'residential-college',
    totalBays: 70,
    occupiedBays: 58,
    status: 'available',
    permissions: ['any'],
    hasBayLevelData: false,
  },
]

export const freeBays = (zone: ParkingZone) => zone.totalBays - zone.occupiedBays

export const demoTotalFree = demoZones.reduce((sum, zone) => sum + freeBays(zone), 0)
