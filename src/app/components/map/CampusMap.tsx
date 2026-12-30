import { type CSSProperties, type ReactNode } from 'react'
import { useElementSize } from '../../../hooks/useElementSize'
import type { CampusMapSource, MapPoint } from '../../../types/campusMap'
import { Cloud } from '../Cloud'
import { MapControls } from './MapControls'
import { useMapCamera, type MapInsets } from './useMapCamera'

export interface MapRouteLayer {
  id: string
  path: string
  kind: 'driving' | 'walking'
  /** Draws the line quietly, for context. */
  faded?: boolean
}

interface CampusMapProps {
  /** Replaceable artwork and positions. */
  source: CampusMapSource
  focus: MapPoint[]
  focusKey: string
  insets: MapInsets
  /** Distance from the bottom to the map buttons, when it differs from the inset. */
  edge?: number
  maxScale?: number
  fill?: boolean
  routes?: MapRouteLayer[]
  /** Markers, placed with `MapAnchor`. */
  children?: ReactNode
  /** Where the recenter button goes. Null when location is off. */
  currentLocation: MapPoint | null
  onLocationUnavailable?: () => void
  /** Hides the zoom buttons, for example under an expanded sheet. */
  controls?: boolean
}

function RouteLine({ path, kind, faded, scale }: Omit<MapRouteLayer, 'id'> & { scale: number }) {
  const size = (pixels: number) => pixels / scale
  if (kind === 'walking') {
    return (
      <g fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={faded ? 0.5 : 1}>
        <path d={path} stroke="var(--ps-white)" strokeWidth={size(10)} opacity="0.85" />
        <path d={path} stroke="var(--ps-rose)" strokeWidth={size(5.5)} strokeDasharray={`0.1 ${size(10)}`} />
      </g>
    )
  }
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={faded ? 0.55 : 1}>
      <path d={path} stroke="var(--ps-route)" strokeWidth={size(17)} opacity="0.38" />
      <path d={path} pathLength={1} stroke="var(--ps-royal)" strokeWidth={size(8.5)} className="ps-route-draw" />
      <path d={path} pathLength={1} stroke="var(--ps-route-core)" strokeWidth={size(3)} className="ps-route-flow" />
    </g>
  )
}

/**
 * Pannable campus map. It draws whatever `source` describes, so the conceptual
 * artwork can be replaced with real geography without touching the screens.
 */
export function CampusMap({
  source, focus, focusKey, insets, edge = insets.bottom, maxScale, fill, routes = [], children, currentLocation, onLocationUnavailable, controls = true,
}: CampusMapProps) {
  const { ref, node, width, height } = useElementSize<HTMLDivElement>()
  const { image } = source
  const { camera, transform, handlers, zoomIn, zoomOut, refit, centreOn } = useMapCamera({
    viewport: node, view: { width, height }, image, focus, focusKey, insets, maxScale, fill,
  })

  return (
    <>
      <div
        ref={ref}
        role="region"
        aria-label={`${source.conceptual ? 'Conceptual campus map' : 'Campus map'}. Use the arrow keys to move and plus or minus to zoom.`}
        tabIndex={0}
        {...handlers}
        className="absolute inset-0 cursor-grab touch-none overflow-hidden bg-[linear-gradient(180deg,#cfe0fa_0%,#e4edfc_55%,#d7e5fb_100%)] select-none focus-visible:outline-offset-[-6px] active:cursor-grabbing"
      >
        <Cloud className="top-[6%] left-[4%] w-56 opacity-70" />
        <Cloud className="right-[2%] bottom-[8%] w-72 opacity-70" offset={11} distance={-30} />
        <div
          className="ps-camera absolute top-0 left-0"
          data-animate={camera.animate}
          data-zoomed={camera.scale > 0.34}
          style={{ width: image.width, height: image.height, transform, '--ps-map-scale': camera.scale, visibility: width ? 'visible' : 'hidden' } as CSSProperties}
        >
          <img {...image} sizes="(min-width: 48rem) 3600px, 1200px" draggable={false} className="block size-full max-w-none" />
          <svg viewBox={`0 0 ${image.width} ${image.height}`} className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden="true">
            {routes.map(({ id, ...route }) => <RouteLine key={id} {...route} scale={camera.scale} />)}
          </svg>
          {children}
        </div>
      </div>
      {controls && (
        <MapControls
          bottom={edge}
          onZoomIn={zoomIn}
          onZoomOut={zoomOut}
          onRefit={refit}
          locationOff={!currentLocation}
          onLocate={() => (currentLocation ? centreOn(currentLocation) : onLocationUnavailable?.())}
        />
      )}
    </>
  )
}
