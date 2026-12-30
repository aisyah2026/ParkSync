import { createContext } from 'react'
import type { UserRole, VehicleType } from '../types'
import type { ParkingArea } from '../types/parkingView'

/**
 * Lets Director Mode show the parking components with the figures of a staged
 * scenario. It carries derived areas only; it is not a second store. Without a
 * provider every hook in `useParkingData` reads the shared data as usual. When
 * the simulation engine (Part 6B) drives the shared data, remove this context.
 */
export const ParkingScenarioContext = createContext<{ areas: ParkingArea[]; role: UserRole; vehicle: VehicleType } | null>(null)
