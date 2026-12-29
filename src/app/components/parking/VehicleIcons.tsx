import { Car, Motorbike } from 'lucide-react'
import type { VehicleType } from '../../../types'
import { vehicleLabel } from '../../../utils/availability'

const icons = { car: Car, motorcycle: Motorbike } as const

export function VehicleIcon({ type, size = 18 }: { type: VehicleType; size?: number }) {
  const Icon = icons[type]
  return <Icon size={size} aria-hidden="true" />
}

/** Which vehicles an area accepts. */
export function VehicleIcons({ types }: { types: VehicleType[] }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-royal" title={types.map((type) => vehicleLabel[type]).join(' and ')}>
      {types.map((type) => <VehicleIcon key={type} type={type} />)}
      <span className="sr-only">For {types.map((type) => vehicleLabel[type].toLowerCase()).join(' and ')}</span>
    </span>
  )
}
