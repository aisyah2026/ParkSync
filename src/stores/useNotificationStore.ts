import { create } from 'zustand'

/**
 * Journey notifications (Phase 6C §8, refined in Phase 6D §2C): event-driven
 * notices derived from the canonical simulation state. The watcher (which
 * observes real state transitions) owns spam suppression; the store holds
 * presentation state only and never changes occupancy:
 *
 * - `raise` shows a notice unless the driver already dismissed an identical
 *   one (same kind, area, bay). A genuinely new occurrence — an outage after
 *   recovery, the facility filling again after space freed up — carries a
 *   different watcher-assigned episode, so it can notify again.
 * - `dismiss` records the driver's decision (or explicit action) and clears
 *   the notice.
 * - `reset` forgets everything at a journey boundary, so dismissed notices
 *   never leak into unrelated journeys.
 */

export type NotificationKind =
  | 'bay-taken'
  | 'facility-full'
  | 'facility-unverified'
  | 'facility-verified'

export interface JourneyNotification {
  /** Monotonic id, so keys stay unique even for repeated kinds. */
  readonly id: number
  readonly kind: NotificationKind
  /** Facility the notification is about. */
  readonly areaId: string
  readonly areaName: string
  /** Bay label when the notification is about the driver's chosen bay. */
  readonly bayLabel?: string
  /** Short human explanation of what changed. */
  readonly title: string
  readonly body: string
  /** Campus clock (minutes after midnight) when it was raised. */
  readonly atMinutes: number
  /** Watcher-assigned occurrence number of this (kind, area, bay) state. */
  readonly episode: number
}

interface NotificationStore {
  /** The single active notification (dismiss to reveal a queued one). */
  active: JourneyNotification | null
  /** Dismissed notification signatures (kind, area, bay, episode). */
  dismissed: string[]
  /** Raise a notification unless an identical one was already dismissed. */
  raise: (notification: Omit<JourneyNotification, 'id'>) => void
  /** The driver chose an action; the notice goes away for good. */
  dismiss: () => void
  /** Journey reset: everything is forgotten, including dismissal memory. */
  reset: () => void
}

let nextId = 1

const signature = (n: Omit<JourneyNotification, 'id'>) => `${n.kind}:${n.areaId}:${n.bayLabel ?? ''}:${n.episode}`

export const useNotificationStore = create<NotificationStore>()((set, get) => ({
  active: null,
  dismissed: [],
  raise: (notification) => {
    const sig = signature(notification)
    if (get().dismissed.includes(sig)) return
    set({ active: { ...notification, id: nextId++ } })
  },
  dismiss: () => {
    const active = get().active
    if (!active) return
    set({ active: null, dismissed: [...get().dismissed, signature(active)] })
  },
  reset: () => set({ active: null, dismissed: [] }),
}))
