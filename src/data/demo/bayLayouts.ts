import type { ParkingBay, ParkingStatus, ParkingZone, VehicleType } from '../../types'
import type { BayLayout } from '../../types/parkingView'

interface LayoutSpec {
  arrangement: BayLayout['arrangement']
  sections: number
  perRow: number
  sectionName: string
  restricted: number
  unverified: number
  seed: number
}

/** Schematic layouts with simulated bays. They are not official UM layouts or counts. */
export const layoutSpecs: Record<string, LayoutSpec> = {
  'demo-faculty-a': { arrangement: 'rows', sections: 4, perRow: 10, sectionName: 'Section', restricted: 4, unverified: 3, seed: 5 },
  'demo-chancellery-court': { arrangement: 'rows', sections: 2, perRow: 10, sectionName: 'Section', restricted: 4, unverified: 0, seed: 11 },
  'demo-law': { arrangement: 'rows', sections: 2, perRow: 9, sectionName: 'Section', restricted: 2, unverified: 0, seed: 3 },
  'demo-dtc-loop': { arrangement: 'kerbside', sections: 5, perRow: 7, sectionName: 'Stretch', restricted: 3, unverified: 2, seed: 23 },
  'demo-lakeside': { arrangement: 'kerbside', sections: 2, perRow: 7, sectionName: 'Stretch', restricted: 0, unverified: 0, seed: 7 },
  'demo-kk10': { arrangement: 'rows', sections: 5, perRow: 7, sectionName: 'Section', restricted: 4, unverified: 1, seed: 17 },
  'demo-kk2': { arrangement: 'rows', sections: 2, perRow: 10, sectionName: 'Section', restricted: 2, unverified: 1, seed: 29 },
  'demo-moto-central': { arrangement: 'rows', sections: 2, perRow: 12, sectionName: 'Shelter', restricted: 1, unverified: 2, seed: 13 },
  'demo-moto-fsktm': { arrangement: 'rows', sections: 2, perRow: 9, sectionName: 'Shelter', restricted: 1, unverified: 0, seed: 19 },
  'demo-moto-north': { arrangement: 'rows', sections: 1, perRow: 12, sectionName: 'Shelter', restricted: 0, unverified: 1, seed: 31 },
}

/**
 * Spreads a fixed set of statuses over the bays so the picture agrees with the
 * area totals. The result never changes between visits; nothing here simulates.
 */
export function buildLayout(zone: ParkingZone, vehicleTypes: VehicleType[]): BayLayout | undefined {
  const spec = layoutSpecs[zone.id]
  if (!spec) return undefined

  const total = spec.sections * spec.perRow * 2
  const free = zone.totalBays - zone.occupiedBays
  const statuses: ParkingStatus[] = Array.from({ length: total }, (_, index) => {
    if (zone.status === 'unverified') return 'unverified'
    if (index < free) return 'available'
    if (index < free + spec.unverified) return 'unverified'
    return 'occupied'
  })
  let state = spec.seed
  for (let index = total - 1; index > 0; index -= 1) {
    state = (state * 1103515245 + 12345) % 2147483648
    const other = state % (index + 1)
    const held = statuses[index]!
    statuses[index] = statuses[other]!
    statuses[other] = held
  }
  // Restricted bays sit together beside the entrance.
  let restricted = zone.status === 'unverified' ? 0 : spec.restricted
  for (let index = 0; restricted > 0 && index < total; index += 1, restricted -= 1) {
    const displaced = statuses[index]!
    if (displaced !== 'occupied') {
      const swap = statuses.lastIndexOf('occupied')
      statuses[swap] = displaced
    }
    statuses[index] = 'restricted'
  }

  let cursor = 0
  const makeRow = (letter: string, start: number): ParkingBay[] =>
    Array.from({ length: spec.perRow }, (_, index) => {
      const label = `${letter}${start + index}`
      return {
        id: `${zone.id}:${label}`,
        zoneId: zone.id,
        label,
        status: statuses[cursor++]!,
        vehicleTypes,
        permissions: zone.permissions,
      }
    })
  const sections = Array.from({ length: spec.sections }, (_, index) => {
    const letter = String.fromCharCode(65 + index)
    return {
      id: letter,
      label: `${spec.sectionName} ${letter}`,
      rows: [makeRow(letter, 1), makeRow(letter, spec.perRow + 1)] as [ParkingBay[], ParkingBay[]],
    }
  })
  const open = sections[0]!.rows.flat().find((bay) => bay.status === 'available')
    ?? sections.flatMap((section) => section.rows.flat()).find((bay) => bay.status === 'available')
  return { arrangement: spec.arrangement, sections, recommendedBayId: open?.id ?? null }
}
