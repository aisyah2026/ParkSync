import type { ParkingArea } from '../../types/parkingView'
import { availabilityLevel } from '../../utils/availability'
import { arc, circle, project, projectLine, projectShape } from '../projection'
import type { CampusScene, Viewpoint } from '../types'
import { HUB } from './hub'

interface SensorLayerProps {
  scene: CampusScene
  view: Viewpoint
  scale: number
  areas: ParkingArea[]
}

const online = (area: ParkingArea) => availabilityLevel(area) !== 'unverified'

/** One sensor group for each area. Working groups pulse; silent ones are violet, dashed and still. */
export function SensorLayer({ scene, view, scale, areas }: SensorLayerProps) {
  return areas.map((area) => {
    const place = scene.areas[area.id]
    if (!place) return null
    const works = online(area)
    const mast = project(view, [place.gateway[0], place.gateway[1], 1.75])
    const colour = works ? 'var(--ps-route)' : 'var(--ps-status-unverified)'
    return (
      <g key={area.id} fill="none" stroke={colour}>
        {works ? (
          [0, 0.9, 1.8].map((delay) => (
            <path key={delay} d={projectShape(view, circle(place.centre, 1.9))} strokeWidth={3 / scale} fill={colour} fillOpacity="0.1" className="ps-wave" style={{ animationDelay: `${delay}s` }} />
          ))
        ) : (
          <path d={projectShape(view, circle(place.centre, 1.3))} strokeWidth={2.5 / scale} strokeDasharray={`${6 / scale} ${6 / scale}`} />
        )}
        {mast && <circle cx={mast.x} cy={mast.y} r={5 / scale} fill={colour} stroke="#fff" strokeWidth={2.5 / scale} />}
      </g>
    )
  })
}

/** Wireless links from every area to the hub. Silent areas show a broken line and no data. */
export function ConnectivityLayer({ scene, view, scale, areas }: SensorLayerProps) {
  return areas.map((area) => {
    const place = scene.areas[area.id]
    if (!place) return null
    const works = online(area)
    const path = projectLine(view, arc([place.gateway[0], place.gateway[1], 1.75], HUB, 2.2))
    return (
      <g key={area.id} fill="none" strokeLinecap="round">
        <path d={path} stroke="#fff" strokeWidth={5 / scale} opacity={works ? 0.55 : 0.4} />
        <path d={path} stroke={works ? 'var(--ps-royal)' : 'var(--ps-status-unverified)'} strokeWidth={2 / scale} opacity={works ? 0.55 : 0.95} strokeDasharray={works ? undefined : `${3 / scale} ${9 / scale}`} />
        {works && <path d={path} pathLength={1} stroke="var(--ps-route)" strokeWidth={5 / scale} className="ps-link" />}
      </g>
    )
  })
}
