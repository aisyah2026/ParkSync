import { partOf, pathCursor, project, projectBand, projectLine } from '../projection'
import type { ScenePoint, Viewpoint } from '../types'
import { vehicleMatrix, vehiclePicture } from './vehicle'

interface RouteLayerProps {
  view: Viewpoint
  scale: number
  line: ScenePoint[]
  kind: 'driving' | 'walking' | 'searching'
  /** Share of the trip already done, 0 to 1. Leave out to show the whole route without a traveller. */
  share?: number
  faded?: boolean
  /** Vehicle picture used for the traveller. */
  vehicle?: string
}

const colour = {
  driving: { edge: 'var(--ps-royal)', core: '#5cc4ff', glow: 'var(--ps-route)' },
  searching: { edge: '#7d8bb0', core: '#c9d3ea', glow: '#8fa0c6' },
} as const

/** A route painted on the ground. Parts behind buildings are drawn faintly. */
export function RouteLayer({ view, scale, line, kind, share, faded = false, vehicle = 'blue' }: RouteLayerProps) {
  const size = (pixels: number) => pixels / scale
  const opacity = faded ? 0.45 : 1

  if (kind === 'walking') {
    const path = projectLine(view, line)
    const at = share === undefined ? null : project(view, pathCursor(line).at(pathCursor(line).length * share).point)
    return (
      <g fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={opacity}>
        <path d={path} stroke="var(--ps-white)" strokeWidth={size(10)} opacity="0.85" />
        <path d={path} stroke="var(--ps-rose)" strokeWidth={size(5.5)} strokeDasharray={`0.1 ${size(10)}`} />
        {at && (
          <g transform={`translate(${at.x} ${at.y}) scale(${1 / scale})`}>
            <circle r="26" fill="var(--ps-rose)" opacity="0.35" className="ps-pulse-ring" />
            <circle r="11" fill="var(--ps-rose)" stroke="#fff" strokeWidth="4" />
          </g>
        )}
      </g>
    )
  }

  const width = view.wide ? 0.52 * view.symbol : 0.25
  const { edge, core, glow } = colour[kind]
  const whole = projectBand(view, line, width)
  // While searching there is no planned route, only the road already covered.
  const shown = share === undefined ? whole : kind === 'searching' ? projectBand(view, partOf(line, share), width) : whole
  const inner = projectBand(view, kind === 'searching' && share !== undefined ? partOf(line, share) : line, width * 0.5)
  const halo = projectBand(view, kind === 'searching' && share !== undefined ? partOf(line, share) : line, width * 2)
  const cursor = pathCursor(line)
  const spot = share === undefined ? null : cursor.at(cursor.length * share)
  const car = spot && vehicleMatrix(view, spot.point, spot.dx, spot.dy, view.wide ? 0.05 : 0)
  const at = spot && project(view, spot.point)
  return (
    <g opacity={opacity}>
      <path d={halo.clear} fill={glow} opacity="0.32" />
      <path d={shown.clear} fill={edge} />
      <path d={inner.clear} fill={core} />
      <path d={shown.behind} fill={edge} opacity="0.3" />
      {share === undefined && <path d={projectLine(view, line)} pathLength={1} fill="none" stroke="#fff" strokeLinecap="round" strokeWidth={size(3.4)} className="ps-route-flow" />}
      {at && (
        <>
          <circle cx={at.x} cy={at.y} r={size(22)} fill={glow} opacity="0.55" className="ps-pulse-ring" />
          {car && (
            <g transform={view.wide ? `translate(${at.x} ${at.y}) scale(1.9) translate(${-at.x} ${-at.y})` : undefined}>
              <image href={`/images/app/top-${vehicle}.webp`} {...vehiclePicture} transform={car} />
            </g>
          )}
        </>
      )}
    </g>
  )
}
