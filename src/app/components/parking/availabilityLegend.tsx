import type { AvailabilityLevel } from '../../../utils/availability'
import { availabilityStyle } from './availabilityStyle'
import type { LegendItem } from './StatusLegend'

const levels: AvailabilityLevel[] = ['available', 'filling', 'busy', 'full', 'unverified']

export const availabilityLegend: LegendItem[] = levels.map((level) => {
  const { label, color, Icon, meaning } = availabilityStyle[level]
  return {
    id: level,
    label,
    note: meaning,
    symbol: (
      <span className="grid size-6 place-items-center rounded-lg text-white" style={{ backgroundColor: color }}>
        <Icon size={15} strokeWidth={2.6} />
      </span>
    ),
  }
})
