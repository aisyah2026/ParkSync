import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  CampusLocation,
  ParkingBay,
  ParkingZone,
  SimulationScenario,
  SimulationStateStatus,
  UserRole,
  VehicleType,
} from '../types'

interface ParkSyncStore {
  /* User preferences (persisted) */
  userRole: UserRole
  vehicleType: VehicleType
  setUserRole: (role: UserRole) => void
  setVehicleType: (type: VehicleType) => void

  /* Selections (persisted for continuity across routes) */
  destinationId: string | null
  parkingZoneId: string | null
  parkingBayId: string | null
  setDestination: (location: CampusLocation | null) => void
  setParkingZone: (zone: ParkingZone | null) => void
  setParkingBay: (bay: ParkingBay | null) => void

  /* Simulation state (NOT persisted — transient) */
  simulationStatus: SimulationStateStatus
  scenarioId: string | null
  simulationSpeed: number
  setSimulationStatus: (status: SimulationStateStatus) => void
  setScenario: (scenario: SimulationScenario | null) => void
  setSimulationSpeed: (speed: number) => void

  resetSession: () => void
}

/**
 * Single shared store for the application, interactive campus and
 * Director Mode. Occupancy simulation data will live in a separate
 * engine store added in Part 6B — this store holds only selections
 * and simulation controls.
 */
export const useParkSyncStore = create<ParkSyncStore>()(
  persist(
    (set) => ({
      userRole: 'student',
      vehicleType: 'car',
      setUserRole: (role) => set({ userRole: role }),
      setVehicleType: (type) => set({ vehicleType: type }),

      destinationId: null,
      parkingZoneId: null,
      parkingBayId: null,
      setDestination: (location) =>
        set({ destinationId: location?.id ?? null, parkingZoneId: null, parkingBayId: null }),
      setParkingZone: (zone) => set({ parkingZoneId: zone?.id ?? null, parkingBayId: null }),
      setParkingBay: (bay) => set({ parkingBayId: bay?.id ?? null }),

      simulationStatus: 'idle',
      scenarioId: null,
      simulationSpeed: 1,
      setSimulationStatus: (status) => set({ simulationStatus: status }),
      setScenario: (scenario) =>
        set({ scenarioId: scenario?.id ?? null, simulationStatus: scenario ? 'paused' : 'idle' }),
      setSimulationSpeed: (speed) => set({ simulationSpeed: speed }),

      resetSession: () =>
        set({
          destinationId: null,
          parkingZoneId: null,
          parkingBayId: null,
          simulationStatus: 'idle',
          scenarioId: null,
          simulationSpeed: 1,
        }),
    }),
    {
      name: 'parksync-preferences',
      // Persist only user preferences; selections and simulation state are
      // transient (selection ids are persisted for cross-route continuity).
      partialize: (state) => ({
        userRole: state.userRole,
        vehicleType: state.vehicleType,
        destinationId: state.destinationId,
        parkingZoneId: state.parkingZoneId,
        parkingBayId: state.parkingBayId,
      }),
    },
  ),
)
