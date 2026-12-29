import type { AvailabilityLevel } from '../../../utils/availability'
import { Badge } from '../Badge'
import { availabilityStyle } from './availabilityStyle'

export function AvailabilityBadge({ level }: { level: AvailabilityLevel }) {
  const { label, tone, Icon } = availabilityStyle[level]
  return (
    <Badge tone={tone}>
      <Icon size={14} strokeWidth={2.6} aria-hidden="true" />
      {label}
    </Badge>
  )
}
