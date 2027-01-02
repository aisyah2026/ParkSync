import { useState } from 'react'
import { useSimulationStore } from '../../simulation/useSimulationStore'
import { useParkSyncStore } from '../../stores/useParkSyncStore'

/**
 * Development-only simulation verification harness (Part 6B.3, brief §9).
 * Rendered exclusively in dev builds (`import.meta.env.DEV`) and tree-shaken
 * from production. Lets reviewers demonstrate playback, manual events, sensor
 * outage and recovery without adding a permanent control panel to the
 * approved website design.
 */
export function DevSimulationHarness() {
  if (!import.meta.env.DEV) return null

  return <DevHarness />
}

function DevHarness() {
  const [rejection, setRejection] = useState<string | null>(null)
  const playback = useSimulationStore((s) => s.playback)
  const clock = useSimulationStore((s) => s.clock)
  const totals = useSimulationStore((s) => {
    let free = 0
    let total = 0
    for (const area of s.areas) {
      if (area.status === 'unverified') continue
      free += area.totalBays - area.occupiedBays
      total += area.totalBays
    }
    return `${free}/${total}`
  })
  const areaId = 'demo-faculty-a'

  const button = 'rounded-full bg-navy/90 px-3 py-1 text-xs font-semibold text-white shadow hover:bg-navy disabled:opacity-40'
  const row = 'pointer-events-auto flex flex-wrap items-center gap-1.5'

  return (
    <div
      data-dev-harness
      className="pointer-events-none fixed bottom-3 left-3 z-[9999] max-w-md rounded-2xl bg-white/90 p-3 text-navy shadow-lg ring-1 ring-navy/10 backdrop-blur"
    >
      <p className="mb-1 text-[0.7rem] font-bold uppercase tracking-wide text-rose">
        Dev only — simulation harness (stripped from production)
      </p>
      <p className="mb-2 text-xs">
        Clock: <strong>{clock.label}</strong> · Verified free: <strong>{totals}</strong> · Playback: <strong>{playback}</strong>
      </p>
      {rejection && (
        <p className="mb-2 rounded-lg bg-rose/10 px-2 py-1 text-[0.7rem] font-semibold text-rose" role="status">
          Rejected: {rejection}
        </p>
      )}
      <div className={row}>
        <button
          className={button}
          onClick={() => (playback === 'running' ? useSimulationStore.getState().pause() : useSimulationStore.getState().play())}
        >
          {playback === 'running' ? 'Pause' : 'Play'}
        </button>
        <button className={button} onClick={() => useSimulationStore.getState().advance(10 * 60_000)}>
          Advance 10 min
        </button>
        <button className={button} onClick={() => useSimulationStore.getState().reset()}>
          Reset
        </button>
        <button
          className={button}
          onClick={() => {
            // Pick a compatible, selectable, physically vacant bay for the
            // bay-level area; never send a bay-level arrival without a bayId.
            const state = useSimulationStore.getState().state
            const bay = Object.values(state.bays).find(
              (b) => b.areaId === areaId && b.selectable && !b.hasVehicle,
            )
            const outcome = useSimulationStore.getState().applyEvent({
              requestId: `dev-arr-${useSimulationStore.getState().state.eventSeq}`,
              type: 'arrival',
              timestamp: useSimulationStore.getState().state.clockMillis,
              areaId,
              bayId: bay?.id,
              source: 'manual',
            })
            setRejection(outcome.accepted ? null : `${outcome.reason}: ${'detail' in outcome ? outcome.detail : ''}`)
          }}
        >
          Arrival
        </button>
        <button
          className={button}
          onClick={() => useSimulationStore.getState().failSensor(areaId)}
        >
          Outage
        </button>
        <button
          className={button}
          onClick={() => useSimulationStore.getState().recoverSensor(areaId)}
        >
          Reconnect
        </button>
        <button
          className={button}
          onClick={() => useSimulationStore.getState().confirmSensorReading(areaId)}
        >
          Reading
        </button>
        <span className="text-[0.7rem] text-ink/60">Prefs: {useParkSyncStore.getState().userRole}/{useParkSyncStore.getState().vehicleType}</span>
      </div>
    </div>
  )
}
