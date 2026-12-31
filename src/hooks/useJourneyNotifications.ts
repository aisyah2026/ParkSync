import { useEffect, useRef } from 'react'
import { useSimulationStore } from '../simulation/useSimulationStore'
import { useParkSyncStore } from '../stores/useParkSyncStore'
import { useParkingArrivalStore } from '../stores/useParkingArrivalStore'
import { useNotificationStore, type NotificationKind } from '../stores/useNotificationStore'
import { availabilityLevel } from '../utils/availability'
import type { ParkingArea } from '../types/parkingView'

/**
 * Watches the canonical simulation projection for changes that matter to the
 * driver's current selection (Phase 6C §8) and raises journey notifications.
 * Mounted once inside the parking app layout. Pure observation: it changes
 * no occupancy and never redirects the driver — each notice offers actions.
 */

interface WatchedArea {
  status: ParkingArea['status']
  level: string
  occupied: number
  total: number
}

const observe = (area: ParkingArea | undefined, bayId: string | null, allBays: Record<string, { hasVehicle: boolean } | undefined>): WatchedArea & { bayTaken: boolean } => {
  if (!area) return { status: 'available', level: 'available', occupied: 0, total: 0, bayTaken: false }
  const bay = bayId && area.layout ? allBays[bayId] : undefined
  return {
    status: area.status,
    level: availabilityLevel(area),
    occupied: area.occupiedBays,
    total: area.totalBays,
    bayTaken: Boolean(bay?.hasVehicle),
  }
}

export function useJourneyNotifications() {
  const areaId = useParkSyncStore((state) => state.parkingZoneId)
  const bayId = useParkSyncStore((state) => state.parkingBayId)
  const projectedAreas = useSimulationStore((state) => state.areas)
  const bays = useSimulationStore((state) => state.state.bays)
  const raise = useNotificationStore((state) => state.raise)
  const previous = useRef<{ areaId: string | null; bayId: string | null; area: WatchedArea & { bayTaken: boolean } } | null>(null)
  // Occurrence counter per (kind, area): repeated identical state updates
  // keep the same episode number, so a dismissed notice never reappears
  // while the state is unchanged. When the state RETURNS to normal and the
  // same transition happens again (outage after recovery, refill after
  // spaces free up), the counter increments — a genuinely new notice.
  const episodes = useRef(new Map<string, number>())

  useEffect(() => {
    const area = projectedAreas.find((a) => a.id === areaId)
    const current = observe(area, bayId, bays)
    const before = previous.current
    // Only compare like with like: a selection change starts a new baseline.
    previous.current = { areaId, bayId, area: current }
    if (!area || !before || before.areaId !== areaId || before.bayId !== bayId) return

    const bayLabel = area.layout?.sections.flatMap((s) => s.rows.flat()).find((b) => b.id === bayId)?.label
    const atMinutes = useSimulationStore.getState().clock.minutes
    // The driver's own confirmed parking arrival occupies their bay by design
    // (Phase 6C §9) — that is not "someone took my bay".
    const ownArrival = useParkingArrivalStore.getState().appliedKey?.startsWith(`${useParkSyncStore.getState().destinationId}|${areaId}`) ?? false

    const transitions: { when: boolean; kind: NotificationKind; title: string; body: string }[] = [
      {
        when: !ownArrival && !before.area.bayTaken && current.bayTaken && current.status !== 'unverified',
        kind: 'bay-taken',
        title: bayLabel ? `Bay ${bayLabel} has been taken` : 'Your bay has been taken',
        body: `Someone parked in your bay at ${area.name}. Pick another one or see other areas.`,
      },
      {
        // Reported (verified) fullness only: an area whose sensor is blind
        // cannot claim it is full — its display is unverified, not a count
        // (Phase 6D §2C).
        when: before.area.status !== 'unverified' && current.status !== 'unverified'
          && before.area.level !== 'full' && current.level === 'full',
        kind: 'facility-full',
        title: `${area.name} is now full`,
        body: 'The last free space was just taken. You are still going to your destination.',
      },
      {
        when: before.area.status !== 'unverified' && current.status === 'unverified',
        kind: 'facility-unverified',
        title: `We can’t confirm spaces at ${area.name}`,
        body: 'Updates from this area have stopped, so free spaces there may already be taken.',
      },
      {
        // Recovery claims only what the fresh reading supports: if the area
        // is also full, the notice says it is reporting again, full.
        when: before.area.status === 'unverified' && current.status !== 'unverified',
        kind: 'facility-verified',
        title: current.level === 'full' ? `${area.name} is reporting again — full` : `${area.name} is reporting again`,
        body: current.level === 'full'
          ? 'A fresh reading confirms this area again. It is full right now, so verified alternatives are offered.'
          : 'A fresh reading confirms spaces here. It is open to you again.',
      },
    ]
    for (const { when, kind, title, body } of transitions) {
      if (!when) continue
      // Episode numbering lives with the watcher, which knows the real
      // transitions: one episode per continuous occurrence of a state; the
      // count increments only after the state went back to normal in between.
      const key = `${kind}:${area.id}`
      const episode = (episodes.current.get(key) ?? 0) + 1
      episodes.current.set(key, episode)
      raise({ kind, areaId: area.id, areaName: area.name, bayLabel: kind === 'bay-taken' ? bayLabel : undefined, title, body, atMinutes, episode })
    }
  }, [areaId, bayId, projectedAreas, bays, raise])
}
