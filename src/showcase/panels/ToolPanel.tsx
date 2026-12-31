import { Camera, LogIn, LogOut, MonitorPlay, RotateCcw, SlidersHorizontal, X, type LucideIcon } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { viewpoint } from '../../campus/data/viewpoints'
import { destinations } from '../../hooks/useParkingData'
import type { ParkingArea } from '../../types/parkingView'
import { formatClock, freeSpaces } from '../../utils/availability'
import { cameraPresets } from '../data/cameraPresets'
import { pillars } from '../data/pillars'
import type { Pillar } from '../types'
import type { Director } from '../useDirector'
import { useShowcaseStore, type ToolTab } from '../useShowcaseStore'
import { useSimulationStore } from '../../simulation/useSimulationStore'
import { useState } from 'react'
import { Group, Slider, Toggle } from './controls'
import { OverlaySwitches } from './OverlaySwitches'

const tabs: { id: ToolTab; label: string; Icon: LucideIcon }[] = [
  { id: 'scene', label: 'Scene', Icon: SlidersHorizontal },
  { id: 'camera', label: 'Camera', Icon: Camera },
  { id: 'overlays', label: 'Overlays', Icon: MonitorPlay },
]

const percent = (value: number) => `${Math.round(value * 100)}%`
const small = 'flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-white px-3 text-sm font-bold text-royal-deep shadow-soft hover:shadow-float disabled:opacity-45'

function SceneTab({ director, areas }: { director: Director; areas: ParkingArea[] }) {
  const { scenario, scene } = director
  const { controls, setControls, overlays, setOverlays, applyScenarioEvent, manualEvents } = useShowcaseStore(useShallow(({ controls, setControls, overlays, setOverlays, applyScenarioEvent, manualEvents }) => ({ controls, setControls, overlays, setOverlays, applyScenarioEvent, manualEvents })))
  const area = areas.find((item) => item.id === (scene.areaId ?? scenario.areaId))!
  // Physical validation during outages: arrivals/departures stay possible
  // while the sensor is blind; the public display simply stays unverified.
  const physicalFree = area.totalBays - area.occupiedBays
  const physicalOccupied = area.occupiedBays
  const [rejection, setRejection] = useState<string | null>(null)
  // Canonical sensor state for the SAME area the command targets — the
  // toggle reflects the engine, never a presentation-only flag.
  const sensorStatus = useSimulationStore((state) => state.state.sensors[area.id]?.status ?? 'online')
  const sensorsConnected = sensorStatus === 'online'

  /** Issue one validated manual simulation command at the current scenario clock. */
  const command = (type: 'arrival' | 'departure' | 'sensor-offline' | 'sensor-recovered' | 'sensor-reading') => {
    const areaId = area.id
    const timestamp = useSimulationStore.getState().state.clockMillis
    const allBays = useSimulationStore.getState().state.bays
    // Bay-level areas: individual compatible bays (selectable vacant for
    // arrivals, physically occupied for departures); count-only areas carry
    // no bay reference. The requestId is assigned by the command boundary.
    const bayId = area.layout
      ? (type === 'arrival'
          ? Object.values(allBays).find((b) => b.areaId === areaId && b.selectable && !b.hasVehicle)?.id
          : Object.values(allBays).find((b) => b.areaId === areaId && b.hasVehicle && b.selectable)?.id)
      : undefined
    const outcome = applyScenarioEvent({ type, timestamp, areaId, bayId, source: 'manual' })
    setRejection(outcome.accepted ? null : `${outcome.reason}: ${'detail' in outcome ? outcome.detail : ''}`)
  }

  /** Nudge the area's occupancy by ±1 through the same validated boundary. */
  const nudgeOccupancy = (up: boolean) => command(up ? 'arrival' : 'departure')

  // Correction D: the slider's value IS the applied history for this area —
  // successful commands count, rejected ones never appear.
  const appliedHere = manualEvents.filter((e) => e.areaId === area.id && (e.type === 'arrival' || e.type === 'departure'))
  const appliedDelta = appliedHere.reduce((sum, e) => sum + (e.type === 'arrival' ? 1 : -1), 0)

  return (
    <>
      <Group title="Traffic and time">
        <Slider label="Traffic density" later min={0} max={1} step={0.05} value={controls.traffic ?? scenario.traffic} text={percent(controls.traffic ?? scenario.traffic)} onChange={(traffic) => setControls({ traffic })} />
        <Slider label="Time of day (lighting)" later min={420} max={1200} step={10} value={controls.clock ?? scenario.clock} text={formatClock(controls.clock ?? scenario.clock)} onChange={(clock) => setControls({ clock })} />
        <p className="mt-1.5 text-xs leading-snug text-ink-muted">Traffic density and time of day are visual settings: they animate the scene and the light, and do not move the simulated clock or parking counts.</p>
      </Group>
      <Group title="Parking">
        <Slider label="Parking occupancy" min={-20} max={20} step={1} value={appliedDelta} text={appliedDelta === 0 ? 'As staged' : `${appliedDelta > 0 ? '+' : '−'}${Math.abs(appliedDelta)} car${Math.abs(appliedDelta) > 1 ? 's' : ''} applied`} onChange={(step) => { const to = Math.round(step); if (to > appliedDelta) nudgeOccupancy(true); else if (to < appliedDelta) nudgeOccupancy(false) }} />
        <p className="mt-1.5 mb-2 text-sm"><span className="font-semibold">{area.name}</span> <span className="text-ink">{area.status === 'unverified' ? 'not verified' : `${freeSpaces(area)} free`}</span></p>
        {rejection && <p className="mb-2 text-xs font-semibold text-rose" role="status">Rejected: {rejection}</p>}
        <div className="flex gap-2">
          {/* Physical rule: vehicles still arrive and leave while the sensor
              is blind; only the public display stays unverified. */}
          <button type="button" className={small} disabled={physicalFree <= 0} onClick={() => command('arrival')}><LogIn size={16} aria-hidden="true" />Arrival</button>
          <button type="button" className={small} disabled={physicalOccupied <= 0} onClick={() => command('departure')}><LogOut size={16} aria-hidden="true" />Departure</button>
        </div>
      </Group>
      <Group title="System">
        <Toggle
          label={`Sensors connected — ${area.name}`}
          note={`Off stops readings from ${area.name}. Reconnecting shows Not verified until a valid reading arrives.`}
          checked={sensorsConnected}
          onChange={(connected) => {
            setControls({ sensorsOnline: connected })
            // Real sensor semantics at the same area the label names: off =
            // sensor-offline; on = reconnection (stays unverified until the
            // Fresh reading button or the scenario issues a valid reading).
            command(connected ? 'sensor-recovered' : 'sensor-offline')
          }}
        />
        <button type="button" className={`${small} mb-2`} disabled={sensorStatus !== 'online'} onClick={() => command('sensor-reading')}>Fresh reading</button>
        <Toggle label="Sensor visualisation" checked={controls.showSensors && overlays.sensors} onChange={(showSensors) => { setControls({ showSensors }); if (showSensors) setOverlays({ sensors: true }) }} />
        <Toggle label="Cloud data transmission" checked={controls.showData && overlays.sensors} onChange={(showData) => { setControls({ showData }); if (showData) setOverlays({ sensors: true }) }} />
        <Toggle label="Routes" checked={overlays.route} onChange={(route) => setOverlays({ route })} />
        <Toggle label="App overlay" checked={overlays.phone} onChange={(phone) => setOverlays({ phone })} />
      </Group>
    </>
  )
}

function CameraTab({ director, areas }: { director: Director; areas: ParkingArea[] }) {
  const { scenario, scene } = director
  const camera = useShowcaseStore((state) => state.camera)
  const setCamera = useShowcaseStore((state) => state.setCamera)
  const shot = camera.shot ?? scene.shot
  const preset = cameraPresets.find((item) => item.id === shot.preset)!
  return (
    <>
      <Group title="Camera preset">
        <Toggle label="Follow the scenario" note="Each scene picks its own camera" checked={!camera.shot} onChange={(on) => setCamera({ shot: on ? null : scene.shot })} />
        <div role="radiogroup" aria-label="Camera preset" className="mt-1.5 grid grid-cols-3 gap-1.5">
          {cameraPresets.map((item) => {
            const active = item.id === shot.preset
            return (
              <label key={item.id} className={`relative cursor-pointer rounded-2xl p-1 has-focus-visible:outline-3 has-focus-visible:outline-royal ${active ? 'bg-[image:var(--ps-gradient-royal)] text-white' : 'hover:bg-white'}`}>
                <input type="radio" name="camera-preset" value={item.id} checked={active} onChange={() => setCamera({ shot: { preset: item.id } })} className="absolute inset-0 cursor-pointer appearance-none outline-none!" />
                <img src={viewpoint(item.thumb).image.thumb} width={320} height={200} alt="" className="h-11 w-full rounded-xl object-cover" />
                <span className="mt-1 block text-center text-xs leading-[1.15] font-semibold text-balance">{item.label}</span>
              </label>
            )
          })}
        </div>
        {preset.target && (
          <label className="mt-3 block text-sm font-semibold">Focus target
            <select
              value={shot.target ?? (preset.target === 'area' ? scenario.areaId : scenario.destinationId)}
              onChange={(event) => setCamera({ shot: { preset: preset.id, target: event.target.value } })}
              className="mt-1 block min-h-11 w-full rounded-xl border-2 border-sky-soft bg-white px-2.5 text-navy"
            >
              {(preset.target === 'area' ? areas : destinations).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
        )}
      </Group>
      <Group title="Movement">
        <Slider label="Zoom" min={1} max={2} step={0.05} value={camera.zoom} text={`${camera.zoom.toFixed(2)}×`} onChange={(zoom) => setCamera({ zoom })} />
        <Slider label="Camera speed" min={0.25} max={2} step={0.25} value={camera.speed} text={`${camera.speed}×`} onChange={(speed) => setCamera({ speed })} />
        <Slider label="Transition" min={0.3} max={3} step={0.1} value={camera.transition} text={`${camera.transition.toFixed(1)} s`} onChange={(transition) => setCamera({ transition })} />
        <Slider label="Camera angle" later min={10} max={80} step={1} value={camera.angle} text={`${camera.angle}°`} onChange={(angle) => setCamera({ angle })} />
        <p className="mt-2 text-sm leading-snug text-ink-muted">Presets show still pictures with a slow push. A camera that moves through the campus comes later.</p>
      </Group>
    </>
  )
}

function OverlaysTab() {
  const pillar = useShowcaseStore((state) => state.pillar)
  const setPillar = useShowcaseStore((state) => state.setPillar)
  const setOverlays = useShowcaseStore((state) => state.setOverlays)
  const options: [Pillar | 'auto', string][] = [['auto', 'Match the scene'], ...Object.entries(pillars).map(([id, item]) => [id as Pillar, item.title] as [Pillar, string])]
  return (
    <>
      <Group title="Shown over the campus">
        <OverlaySwitches />
      </Group>
      <Group title="Industry 5.0 explanation">
        <div role="radiogroup" aria-label="Industry 5.0 explanation" className="space-y-0.5">
          {options.map(([id, label]) => (
            <label key={id} className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm font-semibold">
              <input type="radio" name="pillar" checked={(pillar ?? 'auto') === id} onChange={() => { setPillar(id === 'auto' ? null : id); setOverlays({ industry: true }) }} className="size-4.5 accent-[var(--ps-royal)]" />
              {label}
            </label>
          ))}
        </div>
      </Group>
    </>
  )
}

/** Icon rail with one open drawer at a time, so the picture keeps most of the screen. */
export function ToolPanel({ director, areas }: { director: Director; areas: ParkingArea[] }) {
  const { tab, setTab, resetControls } = useShowcaseStore(useShallow(({ tab, setTab, resetControls }) => ({ tab, setTab, resetControls })))
  const current = tabs.find((item) => item.id === tab)
  return (
    <div className="flex items-start gap-2.5">
      {current && (
        <section aria-label={`${current.label} controls`} className="ps-panel ps-enter flex max-h-[var(--room)] w-[17.5rem] flex-col overflow-hidden rounded-card">
          <header className="flex items-center justify-between pt-2.5 pr-2.5 pb-1 pl-5">
            <h2 className="font-heading text-lg font-extrabold tracking-tight">{current.label}</h2>
            <span className="flex">
              {tab !== 'overlays' && <button type="button" aria-label="Reset controls" title="Reset controls" onClick={resetControls} className="grid size-11 place-items-center rounded-full text-ink hover:bg-white"><RotateCcw size={18} aria-hidden="true" /></button>}
              <button type="button" aria-label="Close controls" onClick={() => setTab(null)} className="grid size-11 place-items-center rounded-full text-ink hover:bg-white"><X size={20} aria-hidden="true" /></button>
            </span>
          </header>
          <div className="ps-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-4">
            {tab === 'scene' && <SceneTab director={director} areas={areas} />}
            {tab === 'camera' && <CameraTab director={director} areas={areas} />}
            {tab === 'overlays' && <OverlaysTab />}
          </div>
        </section>
      )}
      <div role="group" aria-label="Tools" className="ps-panel flex w-[4.8rem] shrink-0 flex-col gap-1 rounded-card p-1.5">
        {tabs.map(({ id, label, Icon }) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(tab === id ? null : id)} className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-[1.25rem] text-xs font-bold transition-colors ${tab === id ? 'bg-[image:var(--ps-gradient-royal)] text-white shadow-soft' : 'text-navy hover:bg-white'}`}>
            <Icon size={20} strokeWidth={2.3} aria-hidden="true" />{label}
          </button>
        ))}
      </div>
    </div>
  )
}
