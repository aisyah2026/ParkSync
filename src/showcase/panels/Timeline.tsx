import { ChevronDown, ChevronUp, Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react'
import { useMemo, useRef, type CSSProperties, type PointerEvent } from 'react'
import { useParkSyncStore } from '../../stores/useParkSyncStore'
import { buildTracks, formatTime, sceneEnd, sceneShare, type Clip } from '../timeline'
import type { Director } from '../useDirector'
import { useShowcaseStore } from '../useShowcaseStore'

const speeds = [0.5, 1, 1.5, 2]
const round = 'grid size-11 shrink-0 place-items-center rounded-full text-navy transition-colors hover:bg-white hover:text-royal-deep disabled:opacity-35 disabled:hover:bg-transparent'

const Now = ({ total }: { total: number }) => {
  const time = useShowcaseStore((state) => state.time)
  return <span className="min-w-22 text-center max-sm:min-w-20 text-sm font-semibold tabular-nums"><span className="text-navy">{formatTime(time)}</span><span className="text-ink-muted"> / {formatTime(total)}</span></span>
}

/** Play, pause, restart, scene steps and speed. */
export function Transport({ director }: { director: Director }) {
  const { scenario, index, playing, speed, toggle, step, restart } = director
  const setSpeed = useParkSyncStore((state) => state.setSimulationSpeed)
  return (
    <div role="group" aria-label="Playback" className="flex items-center gap-0.5">
      <button type="button" aria-label="Restart" title="Restart (R)" onClick={restart} className={round}><RotateCcw size={19} strokeWidth={2.4} aria-hidden="true" /></button>
      <button type="button" aria-label="Previous scene" title="Previous scene (left arrow)" onClick={() => step(-1)} className={round}><SkipBack size={20} fill="currentColor" aria-hidden="true" /></button>
      <button type="button" aria-label={playing ? 'Pause' : 'Play'} title={playing ? 'Pause (space)' : 'Play (space)'} onClick={toggle} className="mx-1 grid size-13 shrink-0 place-items-center rounded-full bg-[image:var(--ps-gradient-action)] text-white shadow-action transition-transform hover:scale-105 motion-reduce:transform-none">
        {playing ? <Pause size={22} fill="currentColor" aria-hidden="true" /> : <Play size={22} fill="currentColor" className="ml-0.5" aria-hidden="true" />}
      </button>
      <button type="button" aria-label="Next scene" title="Next scene (right arrow)" disabled={index === scenario.scenes.length - 1} onClick={() => step(1)} className={round}><SkipForward size={20} fill="currentColor" aria-hidden="true" /></button>
      <Now total={scenario.seconds} />
      <label className="text-sm font-semibold"><span className="sr-only">Playback speed</span>
        <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))} className="min-h-11 rounded-full border-2 border-sky-soft bg-white px-2.5 max-sm:px-1">
          {speeds.map((item) => <option key={item} value={item}>{item}×</option>)}
        </select>
      </label>
    </div>
  )
}

/** Accessible scrubber. It subscribes to the playhead by itself. */
function Scrubber({ director }: { director: Director }) {
  const { scenario, seek } = director
  const time = useShowcaseStore((state) => state.time)
  return <input type="range" aria-label="Timeline position" min={0} max={scenario.seconds} step={0.1} value={time} aria-valuetext={`${formatTime(time)} of ${formatTime(scenario.seconds)}`} onChange={(event) => seek(Number(event.target.value))} className="ps-range block" style={{ '--ps-fill': `${(time / scenario.seconds) * 100}%` } as CSSProperties} />
}

function SceneFill({ director, index }: { director: Director; index: number }) {
  const share = useShowcaseStore((state) => (state.time >= director.scenario.scenes[index]!.at ? sceneShare(director.scenario, index, state.time) : 0))
  return <span className="absolute inset-0 origin-left bg-[var(--ps-tint-royal)]" style={{ transform: `scaleX(${share})` }} aria-hidden="true" />
}

const tones: Record<NonNullable<Clip['tone']>, string> = {
  royal: 'bg-[#4a80d6] text-white',
  rose: 'bg-[#cf3d65] text-white',
  violet: 'bg-[#7461ae] text-white',
  sky: 'bg-[#c4d8f7] text-navy',
}
const gutter = '7.8rem'

function Playhead({ total }: { total: number }) {
  const time = useShowcaseStore((state) => state.time)
  return (
    <span className="pointer-events-none absolute inset-y-0 z-10 w-[2px] -translate-x-1/2 bg-rose-deep" style={{ left: `${(time / total) * 100}%` }} aria-hidden="true">
      <span className="absolute top-0 left-1/2 size-3 -translate-x-1/2 rounded-full border-2 border-white bg-rose-deep" />
    </span>
  )
}

/** All eight tracks. They are worked out from the scenario and cannot be edited yet. */
function Tracks({ director }: { director: Director }) {
  const { scenario, seek } = director
  const tracks = useMemo(() => buildTracks(scenario), [scenario])
  const area = useRef<HTMLDivElement>(null)
  const place = (at: number) => `${(at / scenario.seconds) * 100}%`
  const scrub = (event: PointerEvent) => {
    const box = area.current!.getBoundingClientRect()
    seek(((event.clientX - box.left) / box.width) * scenario.seconds)
  }
  return (
    <div className="ps-scroll mt-2 flex max-h-[calc(50dvh-13rem)] overflow-y-auto border-t border-line pt-2">
      <ul className="shrink-0" style={{ width: gutter }}>
        <li className="h-5" aria-hidden="true" />
        {tracks.map((track) => <li key={track.id} className="flex h-7 items-center text-sm font-semibold text-ink">{track.label}</li>)}
      </ul>
      <div
        ref={area}
        className="relative min-w-0 flex-1 cursor-ew-resize touch-none"
        onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); scrub(event) }}
        onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) scrub(event) }}
      >
        <div className="relative h-5 text-xs text-ink-muted tabular-nums" aria-hidden="true">
          {Array.from({ length: Math.floor(scenario.seconds / 4) + 1 }, (_, i) => i * 4).filter((at) => at < scenario.seconds - 1).map((at) => <span key={at} className="absolute top-0 border-l border-sky-soft pl-1" style={{ left: place(at) }}>{formatTime(at)}</span>)}
        </div>
        {tracks.map((track) => (
          <div key={track.id} className="relative h-7 py-[2px]">
            <span className="absolute inset-x-0 inset-y-[2px] rounded-md bg-white/70" aria-hidden="true" />
            {track.clips.map((clip) => (
              <span key={clip.from} title={clip.label} className={`absolute inset-y-[2px] flex items-center overflow-hidden rounded-md border-r-2 border-white px-2 text-xs font-semibold whitespace-nowrap ${tones[clip.tone ?? 'royal']}`} style={{ left: place(clip.from), width: place(clip.to - clip.from) }}><span className="truncate">{clip.label}</span></span>
            ))}
            {track.marks.map((mark) => (
              <span key={`${mark.at}-${mark.label}`} title={mark.label} className="absolute inset-y-0 flex items-center gap-1 text-xs font-semibold whitespace-nowrap text-navy" style={{ left: place(mark.at) }}>
                <span className="size-2.5 rotate-45 rounded-[3px] border-2 border-white bg-rose-deep shadow-soft" aria-hidden="true" /><span className="rounded-md bg-white/90 px-1.5">{mark.label}</span>
              </span>
            ))}
          </div>
        ))}
        <Playhead total={scenario.seconds} />
      </div>
    </div>
  )
}

/** Bottom dock: transport, scene strip and, when opened, every track. */
export function Timeline({ director }: { director: Director }) {
  const { scenario, index, seek } = director
  const tracksOpen = useShowcaseStore((state) => state.tracksOpen)
  const setTracksOpen = useShowcaseStore((state) => state.setTracksOpen)
  const Icon = tracksOpen ? ChevronDown : ChevronUp
  return (
    <section aria-label="Timeline" className="ps-panel rounded-card px-4 py-2.5">
      <div className="flex items-center gap-3 max-lg:flex-col max-lg:items-stretch max-lg:gap-1">
        <div className="max-lg:self-center"><Transport director={director} /></div>
        <div className="min-w-0 flex-1">
          <Scrubber director={director} />
          <ol className="flex gap-1">
            {scenario.scenes.map((scene, i) => (
              <li key={scene.at} className="min-w-0" style={{ flex: sceneEnd(scenario, i) - scene.at }}>
                <button type="button" aria-current={i === index ? 'step' : undefined} title={scene.title} onClick={() => seek(scene.at)} className={`relative flex h-9 w-full items-center gap-1.5 overflow-hidden rounded-xl border-2 bg-white px-2.5 text-left text-sm font-semibold transition-colors ${i === index ? 'border-royal text-royal-deep' : 'border-white text-navy hover:border-sky-soft'}`}>
                  <SceneFill director={director} index={i} />
                  <span className="relative tabular-nums">{i + 1}</span><span className="relative truncate max-sm:sr-only">{scene.title}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
        <button type="button" aria-expanded={tracksOpen} onClick={() => setTracksOpen(!tracksOpen)} className="flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-bold text-royal-deep hover:bg-white max-lg:hidden"><Icon size={18} strokeWidth={2.6} aria-hidden="true" />Tracks</button>
      </div>
      {tracksOpen && <div className="max-lg:hidden"><Tracks director={director} /></div>}
    </section>
  )
}
