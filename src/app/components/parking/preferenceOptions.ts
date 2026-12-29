import type { UserRole, VehicleType } from '../../../types'
import { roleLabel, vehicleLabel } from '../../../utils/availability'

export interface PreferenceOption<T extends string> {
  value: T
  label: string
  hint: string
}

export const roleOptions: PreferenceOption<UserRole>[] = [
  { value: 'student', label: roleLabel.student, hint: 'Studying at UM' },
  { value: 'staff', label: roleLabel.staff, hint: 'Working at UM' },
  { value: 'visitor', label: roleLabel.visitor, hint: 'Here for the day' },
]
export const vehicleOptions: PreferenceOption<VehicleType>[] = [
  { value: 'car', label: vehicleLabel.car, hint: 'Standard bays' },
  { value: 'motorcycle', label: vehicleLabel.motorcycle, hint: 'Motorcycle bays' },
]
