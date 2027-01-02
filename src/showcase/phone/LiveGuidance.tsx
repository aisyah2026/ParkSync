import { useMemo } from 'react'
import { drivenPath, poseAt } from '../../geography/demoVehicle'
import type { GroundPoint } from '../../geography/groundShapes'
import { guidanceAt } from '../../geography/guidance'
import { buildingMeshSpecs, parkingMeshSpecs, roadMeshSpecs } from '../../geography/scene3d'
import { surroundingBuildings } from '../../geography/surroundings'
import { InstructionPanel } from '../../app/components/navigation/InstructionPanel'
import { legFor } from '../cinematicTravel'
import { routeShareAt } from '../timeline'
import type { Scenario } from '../types'
import { useShowcaseStore } from '../useShowcaseStore'

const line = (points: GroundPoint[], close = false) => `M${points.map((p) => `${p.x.toFixed(1)} ${p.z.toFixed(1)}`).join('L')}${close ? 'Z' : ''}`
/** Metres of map kept on each side of the route. */
const AROUND = 190

/**
 * The driver's own view of the 3D journey: a map that turns with the car or the
 * walker, and the next move with the metres to it. Position, route and
 * distances are those of the 3D scene at the same playhead. In its own file, so
 * the map data loads only for this scenario.
 */
export default function LiveGuidance({ scenario, index, place }: { scenario: Scenario; index: number; place: string }) {
  const time = useShowcaseStore((state) => state.time)
  const leg = legFor(scenario, index)!
  const mode = scenario.scenes[index]!.route!.kind
  const path = useMemo(() => (mode === 'driving' ? drivenPath(leg) : leg.path), [leg, mode])
  const share = routeShareAt(scenario, index, time)
  const at = poseAt(path, share, 7)
  const map = useMemo(() => {
    const some = path.filter((_, i) => i % 12 === 0)
    const near = (points: GroundPoint[]) => points.some((p) => some.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < AROUND))
    const roads = roadMeshSpecs().filter((r) => near(r.path))
    const draw = (wide: boolean) => roads.filter((r) => r.width > 4 === wide).map((r) => line(r.path)).join('')
    return {
      roads: draw(true), paths: draw(false),
      own: buildingMeshSpecs().filter((b) => near([b.polygon[0]!])).map((b) => line(b.polygon, true)).join(''),
      others: surroundingBuildings().filter((b) => near([b.centre])).map((b) => line(b.polygon, true)).join(''),
      lots: parkingMeshSpecs().filter((p) => near([p.boundary[0]!])).map((p) => line(p.boundary, true)).join(''),
    }
  }, [path])
  const driving = mode === 'driving'
  const guidance = guidanceAt(leg, share, mode, place)
  const passed = Math.floor(share * (path.length - 1))
  const ahead = useMemo(() => path.map((p) => `${p.x.toFixed(1)} ${p.z.toFixed(1)}`), [path])
  const end = path.at(-1)!
  const [edge, core] = driving ? ['#1f56b8', '#3f8df2'] : ['#c42a53', '#ff7f9d']
  // Metres across the screen.
  const scale = driving ? 2.5 : 4.2
  return (
    <>
      <div className="absolute inset-0 overflow-hidden bg-[#d9efd6]" style={{ perspective: 900 }}>
        <svg viewBox="-195 -560 390 844" className="absolute inset-0 size-full origin-[50%_66%]" style={{ transform: 'rotateX(46deg) scale(1.55)' }} aria-hidden="true">
          <g transform={`scale(${scale}) rotate(${(-90 - at.heading).toFixed(2)}) translate(${(-at.x).toFixed(2)} ${(-at.z).toFixed(2)})`} strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d={map.paths} stroke="#f4eee6" strokeWidth="2.6" />
            <path d={map.roads} stroke="#ffffff" strokeWidth="10.5" />
            <path d={map.roads} stroke="#c4cfe8" strokeWidth="8" />
            <path d={map.lots} fill="#93a0c6" stroke="#ffffff" strokeWidth="0.8" />
            <path d={map.others} fill="#f3f6fd" stroke="#c9d6ee" strokeWidth="0.8" />
            <path d={map.own} fill="#ffffff" stroke="#8fa9dc" strokeWidth="1" />
            <path d={`M${at.x} ${at.z}L${ahead.slice(passed + 1).join('L')}`} stroke="#ffffff" strokeWidth={driving ? 7.4 : 4.2} />
            <path d={`M${at.x} ${at.z}L${ahead.slice(passed + 1).join('L')}`} stroke={edge} strokeWidth={driving ? 5.4 : 2.8} />
            <path d={`M${at.x} ${at.z}L${ahead.slice(passed + 1).join('L')}`} stroke={core} strokeWidth={driving ? 3 : 1.4} strokeDasharray={driving ? undefined : '0.1 3'} />
            <circle cx={end.x} cy={end.z} r="5.4" fill="#fff" /><circle cx={end.x} cy={end.z} r="3.8" fill={edge} />
          </g>
        </svg>
        <div className="absolute inset-x-0 top-0 h-2/5 bg-[linear-gradient(180deg,#eaf3fe_30%,rgb(234_243_254/0)_100%)]" />
        {/* The traveller */}
        <span className="absolute top-[66%] left-1/2 grid size-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white shadow-lift">
          <span className="grid size-15 place-items-center rounded-full" style={{ background: edge }}><svg width="34" height="34" viewBox="0 0 24 24" fill="#fff"><path d="M12 2.5 20 20.5l-8-4-8 4z" /></svg></span>
        </span>
      </div>
      <div className="absolute inset-x-3 top-15" data-testid="live-guidance"><InstructionPanel {...guidance} metres={Math.max(0, Math.round(guidance.metres / 10) * 10)} mode={mode} /></div>
    </>
  )
}
