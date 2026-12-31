import { Circle, Maximize, Minimize, Monitor, Presentation, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSceneClock } from '../../campus/layers/useSceneClock'
import { ParkingScenarioContext } from '../../hooks/ParkingScenarioContext'
import { useElementSize } from '../../hooks/useElementSize'
import { useFullscreen } from '../../hooks/useFullscreen'
import { useMediaQuery, useReducedMotion } from '../../hooks/useMediaQuery'
import { DirectorViewport } from '../../showcase/DirectorViewport'
import { PresentationOverlays } from '../../showcase/overlays/PresentationOverlays'
import { OverlaySwitches } from '../../showcase/panels/OverlaySwitches'
import { ScenarioRail } from '../../showcase/panels/ScenarioRail'
import { Timeline, Transport } from '../../showcase/panels/Timeline'
import { ToolPanel } from '../../showcase/panels/ToolPanel'
import { ScenarioPhone } from '../../showcase/phone/ScenarioPhone'
import { useDirector, usePlayback, useScenarioAreas, useDirectorScenario } from '../../showcase/useDirector'
import { useDirectorKeys } from '../../showcase/useDirectorKeys'
import { useShowcaseStore, type Stage } from '../../showcase/useShowcaseStore'
import { findScenario } from '../../showcase/data/scenarios'
import type { ScenarioId } from '../../showcase/types'
import { Button } from '../components/Button'
import { FloatingBar } from '../components/FloatingBar'
import { Popover } from '../components/overlay/Popover'

/** 0 before 5:20 PM, 1 from 7:10 PM. */
const duskAt = (clock: number) => Math.min(1, Math.max(0, (clock - 1040) / 110))

/** Director Mode: stages the campus for the demonstration video. */
export function DirectorPage() {
  const root = useRef<HTMLDivElement>(null)
  const desk = useMediaQuery('(min-width: 64rem)')
  const reduced = useReducedMotion()
  const fullscreen = useFullscreen(root)
  const { ref: frame, width, height } = useElementSize<HTMLDivElement>()
  const { ref: dock, height: dockHeight } = useElementSize<HTMLDivElement>()
  const director = useDirector()
  const { scenario, scene, playing, speed, select } = director
  useDirectorScenario(scenario)
  const areas = useScenarioAreas(director)
  // Leaves out the playhead, so playing does not redraw the whole page thirty times a second.
  const { stage, setStage, tab, controls, camera, overlays } = useShowcaseStore(useShallow(({ stage, setStage, tab, controls, camera, overlays }) => ({ stage, setStage, tab, controls, camera, overlays })))
  usePlayback(director)
  const clockRef = useSceneClock(playing && !reduced, speed)

  const { enter, exit, active: isFullscreen } = fullscreen
  const start = useCallback((next: Stage) => { setStage(next); void enter() }, [setStage, enter])
  const leave = useCallback(() => { setStage('edit'); void exit() }, [setStage, exit])
  useDirectorKeys(director, leave)

  // The browser's own Escape closes fullscreen, and should end the presentation with it.
  const wasFullscreen = useRef(false)
  useEffect(() => {
    if (wasFullscreen.current && !isFullscreen) setStage('edit')
    wasFullscreen.current = isFullscreen
  }, [isFullscreen, setStage])

  // Coming back to this page always starts in the workspace.
  useEffect(() => () => setStage('edit'), [setStage])

  // Deep link (?scenario=cinema): select the scenario named in the URL once
  // on mount, so the primary 3D demonstration is directly reachable for
  // presentations and verification. Unknown ids are ignored.
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get('scenario')
    if (requested && requested !== scenario.id && findScenario(requested).id === requested) {
      select(requested as ScenarioId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const editing = stage === 'edit'
  const clock = controls.clock ?? scenario.clock
  const compare = scenario.id === 'compare'
  const scenarioData = useMemo(() => ({ areas, role: scenario.role, vehicle: scenario.vehicle, trips: scenario.trips }), [areas, scenario])

  const clean = { top: 24, right: 24, bottom: stage === 'present' ? 92 : 24, left: 24 }
  const insets = !editing ? clean
    : desk ? { top: 92, right: 100 + (tab ? 290 : 0), bottom: dockHeight + 28, left: 150 }
      : { top: 190, right: 12, bottom: dockHeight + 24, left: 12 }
  const room = { width: width - insets.left - insets.right, height: height - insets.top - insets.bottom }
  // Overlays grow with the picture, so they stay readable in a recording.
  const size = editing ? Math.min(1, Math.max(0.8, room.height / 640)) : Math.min(1.9, Math.max(0.85, Math.min(width / 1440, height / 810)))
  const phoneHeight = Math.min(room.height, (editing ? 540 : 700 * size))
  const showPhone = overlays.phone && scene.phone && !compare && room.width > 560
  const phoneWidth = showPhone ? phoneHeight * 0.508 : 0
  const chosenId = scenario.alternativeId && (scene.route?.areaId ?? scene.areaId) === scenario.alternativeId ? scenario.alternativeId : scenario.areaId

  return (
    <div ref={root} className="ps-parking-app bg-powder font-body text-navy">
      <main ref={frame} className={`relative h-dvh overflow-hidden ${playing ? '' : 'ps-paused'}`} style={{ '--ps-drift-time': `${26 / camera.speed}s` } as CSSProperties}>
        <h1 className="sr-only">Director Mode</h1>
        <DirectorViewport
          director={director}
          areas={areas}
          clock={clockRef}
          dusk={duskAt(clock)}
          insets={compare ? insets : { ...insets, right: insets.right + phoneWidth * 0.8 }}
          markerSize={editing ? 1 : size}
          zoom={width < 1024 ? 1.05 : editing ? 1.24 : 1.14}
        />

        {/* What the audience sees */}
        <div className="pointer-events-none absolute z-10" style={{ top: insets.top, left: insets.left, right: insets.right, bottom: insets.bottom }}>
          <div style={{ zoom: size, width: (room.width - phoneWidth - (phoneWidth ? 16 : 0)) / size, height: room.height / size }}>
            <PresentationOverlays director={director} areas={areas} clock={clock} showBrand={!editing} />
          </div>
          {showPhone && scene.phone && (
            <div className="absolute right-0 bottom-0 drop-shadow-[0_24px_30px_rgb(40_66_120/0.32)]" style={{ width: phoneWidth }}>
              <ParkingScenarioContext.Provider value={scenarioData}>
                <ScenarioPhone screen={scene.phone} scenario={scenario} areaId={scene.areaId ?? scenario.areaId} chosenId={chosenId} clock={clock} index={director.index} />
              </ParkingScenarioContext.Provider>
            </div>
          )}
        </div>

        {editing && (
          <>
            <FloatingBar>
              <button type="button" onClick={() => start('present')} aria-label="Present in fullscreen" title="Present in fullscreen" className="ps-well flex min-h-11 items-center gap-2 rounded-full px-4 text-[0.95rem] font-semibold hover:border-royal max-sm:px-3">
                <Presentation size={19} className="text-royal" aria-hidden="true" /><span className="hidden xl:inline">Present</span>
              </button>
              <Popover
                title="Recording"
                triggerLabel="Record options"
                triggerClassName="flex min-h-11 items-center gap-2 rounded-full bg-[image:var(--ps-gradient-action)] px-4 text-[0.95rem] font-bold text-white shadow-action"
                trigger={<><Circle size={14} fill="currentColor" aria-hidden="true" />Record</>}
              >
                {(close) => (
                  <>
                    <p className="font-heading text-lg font-extrabold tracking-tight">Clean recording mode</p>
                    <p className="mt-1 mb-3 text-sm leading-relaxed text-ink">Hides every control, so screen-recording software such as OBS Studio sees only the campus and what you keep here. ParkSync does not record by itself.</p>
                    <OverlaySwitches />
                    <div className="sticky -bottom-5 -mx-5 -mb-5 border-t border-line bg-[#f5f8fe] px-5 pt-3 pb-4">
                      <Button variant="accent" fullWidth onClick={() => { close(); start('record') }}>Start recording mode</Button>
                      <p className="mt-2 text-center text-sm text-ink">Press Esc to come back. Space plays and pauses.</p>
                    </div>
                  </>
                )}
              </Popover>
            </FloatingBar>

            {desk ? (
              <>
                <div className="absolute top-[92px] left-4 z-20" style={{ maxHeight: height - 92 - dockHeight - 28, display: 'flex' }}><ScenarioRail value={scenario.id} onChange={select} /></div>
                <div className="absolute top-[92px] right-4 z-20" style={{ '--room': `${height - 92 - dockHeight - 28}px` } as CSSProperties}><ToolPanel director={director} areas={areas} /></div>
              </>
            ) : (
              <div className="absolute inset-x-3 top-[84px] z-20"><ScenarioRail row value={scenario.id} onChange={select} /></div>
            )}
            <div ref={dock} className="absolute inset-x-3 bottom-3 z-20 lg:inset-x-4 lg:bottom-4">
              {!desk && <p className="mb-2 flex items-center gap-2 rounded-2xl bg-navy px-4 py-2.5 text-sm text-white"><Monitor size={18} className="shrink-0" aria-hidden="true" />Camera, scene and overlay controls need a larger screen, such as a laptop.</p>}
              <Timeline director={director} />
            </div>
          </>
        )}

        {stage === 'present' && (
          <div className="ps-panel ps-enter absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full py-1.5 pr-2 pl-3">
            <Transport director={director} />
            {fullscreen.supported && <button type="button" aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'} onClick={() => void fullscreen.toggle()} className="grid size-11 place-items-center rounded-full hover:bg-white">{isFullscreen ? <Minimize size={19} aria-hidden="true" /> : <Maximize size={19} aria-hidden="true" />}</button>}
            <button type="button" onClick={leave} className="flex min-h-11 items-center gap-1.5 rounded-full px-4 font-bold text-rose-deep hover:bg-white"><X size={18} strokeWidth={2.6} aria-hidden="true" />Exit</button>
          </div>
        )}
        {stage === 'record' && <RecordingExit onExit={leave} />}
      </main>
    </div>
  )
}

/** Shows how to leave for three seconds, then again whenever the pointer moves or it gets focus. */
function RecordingExit({ onExit }: { onExit: () => void }) {
  const [shown, setShown] = useState(true)
  useEffect(() => {
    let timer = window.setTimeout(() => setShown(false), 3000)
    const wake = () => {
      setShown(true)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setShown(false), 2200)
    }
    window.addEventListener('pointermove', wake)
    window.addEventListener('pointerdown', wake)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointermove', wake)
      window.removeEventListener('pointerdown', wake)
    }
  }, [])
  return (
    <>
      {!shown && <style>{'main { cursor: none }'}</style>}
      <button type="button" onClick={onExit} className={`ps-panel absolute top-4 right-4 z-30 flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-bold transition-opacity duration-500 focus-visible:opacity-100 ${shown ? 'opacity-100' : 'opacity-0'}`}>
        <X size={17} strokeWidth={2.8} className="text-rose-deep" aria-hidden="true" />Exit recording mode<kbd className="rounded-md bg-powder px-1.5 py-0.5 text-xs">Esc</kbd>
      </button>
    </>
  )
}
