import { Ban, CircleCheck, CircleHelp, Gauge, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { AvailabilityLevel } from '../../../utils/availability'

interface AvailabilityStyle {
  label: string
  tone: 'info' | 'warning' | 'accent' | 'danger' | 'unverified'
  /** Fill for meters, markers and dots. */
  color: string
  Icon: LucideIcon
  /** One line for the map legend. */
  meaning: string
}

/** Each level has its own colour, icon and word, so colour is never the only cue. */
export const availabilityStyle: Record<AvailabilityLevel, AvailabilityStyle> = {
  available: { label: 'Available', tone: 'info', color: 'var(--ps-status-available)', Icon: CircleCheck, meaning: 'Plenty of space' },
  filling: { label: 'Filling', tone: 'warning', color: 'var(--ps-status-warning)', Icon: Gauge, meaning: 'Under 40% free' },
  busy: { label: 'Busy', tone: 'accent', color: 'var(--ps-status-occupied)', Icon: TriangleAlert, meaning: 'Under 25% free' },
  full: { label: 'Full', tone: 'danger', color: 'var(--ps-status-error)', Icon: Ban, meaning: 'No free spaces' },
  unverified: { label: 'Not verified', tone: 'unverified', color: 'var(--ps-status-unverified)', Icon: CircleHelp, meaning: 'Reading out of date' },
}
