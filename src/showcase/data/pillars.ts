import { HeartHandshake, Leaf, ShieldCheck, type LucideIcon } from 'lucide-react'
import type { Pillar } from '../types'

/** Short Industry 5.0 explanations. Benefits are worded as possible, because nothing has been measured. */
export const pillars: Record<Pillar, { title: string; Icon: LucideIcon; points: string[] }> = {
  human: { title: 'Human-centricity', Icon: HeartHandshake, points: ['Less uncertainty when looking for parking', 'Suggestions that fit the driver’s needs', 'The driver makes the final decision'] },
  sustainability: { title: 'Sustainability', Icon: Leaf, points: ['Could reduce unnecessary driving', 'Could lower fuel use and emissions'] },
  resilience: { title: 'Resilience', Icon: ShieldCheck, points: ['Sensor failures are detected', 'Unverified spaces are clearly marked', 'Verified alternatives are offered'] },
}
