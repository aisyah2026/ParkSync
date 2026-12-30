import { Radio, WifiOff } from 'lucide-react'
import type { ReactNode } from 'react'
import { MapAnchor, ParkingMarker } from '../../app/components/map/MapMarkers'
import type { CampusDestination, ParkingArea } from '../../types/parkingView'
import { inShot, project } from '../projection'
import type { CampusScene, ScenePoint } from '../types'
import type { Shot } from '../viewport/shot'

/** Pins anything to a scene position. */
function SceneAnchor({ shot, at, front, children }: { shot: Shot; at: ScenePoint; front?: boolean; children: ReactNode }) {
  const point = project(shot.view, at)
  return point && inShot(shot.view, at) ? <MapAnchor point={point} front={front}>{children}</MapAnchor> : null
}

interface LandmarkLabelsProps {
  shot: Shot
  scene: CampusScene
  destinations: CampusDestination[]
  selectedId?: string | null
  /** Leave out where labels are only for reading. */
  onSelect?: (id: string) => void
  /** Areas whose markers the names should not cover. */
  avoid?: ParkingArea[]
  /** Shows the selected landmark and no other. */
  only?: boolean
}

const stems = [24, 6, 50, 76, 102, 128, 154]

/** Names that float over the buildings on a thin stem. */
export function LandmarkLabels({ shot, scene, destinations, selectedId, onSelect, only, avoid = [] }: LandmarkLabelsProps) {
  // Boxes already taken, in screen pixels. Each name takes the shortest stem that keeps clear of them.
  const taken = avoid.flatMap((area) => {
    const centre = scene.areas[area.id]?.centre
    const point = centre && project(shot.view, [centre[0], centre[1], 0.7])
    return point ? [{ x: point.x * shot.scale, y: point.y * shot.scale - 26, width: 76 }] : []
  })
  const stemFor = (at: ScenePoint, name: string) => {
    const point = project(shot.view, at)
    if (!point) return stems[0]!
    const box = { x: point.x * shot.scale, y: point.y * shot.scale, width: name.length * 7.6 + 44 }
    const stem = stems.find((height) => taken.every((other) => Math.abs(other.x - box.x) > (other.width + box.width) / 2 || Math.abs(other.y - (box.y - height - 18)) > 36)) ?? stems[0]!
    taken.push({ ...box, y: box.y - stem - 18 })
    return stem
  }
  return destinations.filter((item) => !only || item.id === selectedId).map((item) => {
    const at = scene.landmarks[item.id]
    if (!at) return null
    const selected = item.id === selectedId
    const stem = stemFor(at, item.shortName)
    // A tall building can push its own name under the bar. Slide it down until it is in view.
    const top = selected ? project(shot.view, at) : null
    const slide = top ? Math.max(0, (shot.clear.top - top.y) * shot.scale + stem + 38) : 0
    const look = selected
      ? 'bg-[image:var(--ps-gradient-action)] text-white'
      : `bg-white/92 text-navy ${onSelect ? 'group-hover:bg-white group-hover:text-rose-deep' : ''}`
    const body = (
      <>
        <span className={`flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-bold whitespace-nowrap shadow-float ${look}`}>
          <span className={`size-2.5 rounded-full border-2 ${selected ? 'border-white bg-white/30' : 'border-rose bg-white'}`} aria-hidden="true" />
          {item.shortName}
        </span>
        <span className="w-[2px] bg-white shadow-[0_0_4px_rgb(40_70_130/0.5)]" style={{ height: stem }} aria-hidden="true" />
        <span className={`-mt-1 size-2 rounded-full border-2 border-white ${selected ? 'bg-rose-deep' : 'bg-rose'}`} aria-hidden="true" />
      </>
    )
    const place = 'group absolute bottom-0 left-0 flex -translate-x-1/2 translate-y-1 flex-col items-center'
    return (
      // Its own stacking level keeps the stems of other names behind the parking markers.
      <div key={item.id} className={selected ? undefined : 'isolate'}>
      <SceneAnchor shot={shot} at={at} front={selected}>
        {onSelect ? (
          <button type="button" aria-label={`${item.shortName === item.name ? '' : `${item.shortName}, `}${item.name}. Look at this landmark`} aria-pressed={selected} onClick={() => onSelect(item.id)} style={{ bottom: -slide }} className={`${place} after:absolute after:-inset-x-1 after:-top-2 after:h-11 rounded-full`}>{body}</button>
        ) : (
          <span className={place} style={{ bottom: -slide }}>{body}</span>
        )}
      </SceneAnchor>
      </div>
    )
  })
}

interface AreaMarkersProps {
  shot: Shot
  scene: CampusScene
  areas: ParkingArea[]
  selectedId?: string | null
  onSelect?: (id: string) => void
}

/** The parking markers of the app, placed in the scene. */
export function AreaMarkers({ shot, scene, areas, selectedId, onSelect }: AreaMarkersProps) {
  return areas.map((area) => {
    const place = scene.areas[area.id]
    const at: ScenePoint | undefined = place && [place.centre[0], place.centre[1], 0.7]
    const point = at && inShot(shot.view, at, -30) ? project(shot.view, at) : null
    return point && <ParkingMarker key={area.id} area={area} point={point} selected={area.id === selectedId} onSelect={() => onSelect?.(area.id)} />
  })
}

/** Badge at the end of the wireless links. */
export function HubMarker({ shot, at, icon, label }: { shot: Shot; at: ScenePoint; icon: ReactNode; label: string }) {
  return (
    <SceneAnchor shot={shot} at={at} front>
      <span className="ps-panel absolute flex h-11 -translate-1/2 items-center gap-2 rounded-full pr-4 pl-1.5 text-sm font-bold whitespace-nowrap text-navy">
        <span className="grid size-8 place-items-center rounded-full bg-[image:var(--ps-gradient-royal)] text-white" aria-hidden="true">{icon}</span>
        {label}
      </span>
    </SceneAnchor>
  )
}

/** Small note beside a sensor in the close-up views. */
export function SensorNote({ shot, at, offline, children }: { shot: Shot; at: ScenePoint; offline?: boolean; children: ReactNode }) {
  const Icon = offline ? WifiOff : Radio
  return (
    <SceneAnchor shot={shot} at={at} front>
      <span className={`ps-pop absolute bottom-10 left-0 flex -translate-x-1/2 items-center gap-2 rounded-2xl border-2 border-white px-3.5 py-2 text-sm font-bold whitespace-nowrap text-white shadow-float ${offline ? 'bg-[#6c59a6]' : 'bg-navy'}`}>
        <Icon size={17} strokeWidth={2.6} aria-hidden="true" />
        {children}
      </span>
    </SceneAnchor>
  )
}
