import { arc, circle, project, projectLine, projectShape } from '../projection'
import type { CampusScene, ScenePoint, Viewpoint } from '../types'

interface DetectionLayerProps {
  scene: CampusScene
  view: Viewpoint
  scale: number
  state: 'free' | 'occupied' | 'offline'
  /** Shows data leaving the sensor for the gateway. */
  sending?: boolean
}

/** Size of the effects for a real parking space. */
const SIZE = 0.38
const colours = { free: 'var(--ps-route)', occupied: '#ff5f88', offline: 'var(--ps-status-unverified)' }

/** Close-up sensor effects: the bay state, the detection waves and the signal to the gateway. */
export function DetectionLayer({ scene, view, scale, state, sending = false }: DetectionLayerProps) {
  const { focusSensor, bay, gateway, sensors } = scene.closeUp
  const colour = colours[state]
  const [x, y, z0 = 0] = focusSensor
  const at = (radius: number, z: number) => projectShape(view, circle([x, y, z0 + z * SIZE] as ScenePoint, radius * SIZE))
  const spot = project(view, [x, y, z0 + 0.02])
  return (
    <g fill="none" stroke={colour} strokeLinecap="round">
      <path d={projectShape(view, bay)} fill={colour} fillOpacity={state === 'offline' ? 0.14 : 0.3} strokeWidth={4 / scale} strokeDasharray={state === 'offline' ? `${12 / scale} ${10 / scale}` : undefined} style={{ transition: 'fill 500ms, stroke 500ms' }} />
      {state !== 'offline' && [0, 0.68, 1.36, 2.04].map((delay) => (
        <path key={delay} d={at(1.15, 0.12)} strokeWidth={5 / scale} fill={colour} fillOpacity="0.08" className="ps-wave" style={{ animationDelay: `${delay}s` }} />
      ))}
      {state !== 'offline' && [0, 1, 2, 3].map((step) => (
        <path key={step} d={at(0.2 + step * 0.13, 0.2 + step * 0.2)} strokeWidth={(5 - step * 0.8) / scale} className="ps-chevron" style={{ animationDelay: `${step * 0.25}s`, opacity: 0.8 - step * 0.15 }} />
      ))}
      {spot && <circle cx={spot.x} cy={spot.y} r={7 / scale} fill={colour} stroke="#fff" strokeWidth={3 / scale} />}
      {sending && sensors.slice(0, 11).map((sensor, i) => {
        const path = projectLine(view, arc(sensor, gateway, 0.5 + i * 0.02))
        const main = sensor === focusSensor
        return (
          <g key={i} opacity={main ? 1 : 0.35}>
            <path d={path} stroke="#fff" strokeWidth={(main ? 9 : 4) / scale} opacity="0.5" />
            <path d={path} stroke="var(--ps-royal)" strokeWidth={(main ? 4 : 2) / scale} />
            <path d={path} pathLength={1} stroke="var(--ps-route)" strokeWidth={(main ? 9 : 5) / scale} className="ps-link" style={{ animationDelay: `${-i * 0.4}s` }} />
          </g>
        )
      })}
    </g>
  )
}
