import { useImperativeHandle, useMemo, type CSSProperties, type ReactNode, type Ref } from 'react'
import { useMapCamera, type MapInsets } from '../../app/components/map/useMapCamera'
import { Cloud } from '../../app/components/Cloud'
import { useElementSize } from '../../hooks/useElementSize'
import { project } from '../projection'
import type { ScenePoint, Viewpoint } from '../types'
import type { CameraHandle, Shot } from './shot'

export interface ShotLayerProps {
  view: Viewpoint
  /** Keeps this scene position in the middle of the clear area. */
  focus?: ScenePoint
  zoom: number
  insets: MapInsets
  /** 0 is day, 1 is dusk. */
  dusk: number
  bare: boolean
  drift: boolean
  interactive: boolean
  label: string
  /** Enlarges the markers, for a recording on a large screen. */
  markerSize?: number
  camera?: Ref<CameraHandle>
  /** Drawn on the picture, in picture pixels. */
  ground?: (shot: Shot) => ReactNode
  /** Placed on the picture with `MapAnchor`, at a constant size. */
  markers?: (shot: Shot) => ReactNode
}

/** One camera view with everything drawn on it. Pans and zooms inside the still. */
export function ShotLayer({ view, focus, zoom, insets, dusk, bare, drift, interactive, label, markerSize = 1, camera: handle, ground, markers }: ShotLayerProps) {
  const { ref, node, width, height } = useElementSize<HTMLDivElement>()
  const at = focus && project(view, focus)
  const x = at ? at.x : view.width / 2
  const y = at ? at.y : view.height / 2
  const points = useMemo(() => [{ x, y }], [x, y])
  const cover = useMemo(() => ({ zoom }), [zoom])
  const { camera, transform, handlers, zoomIn, zoomOut, refit } = useMapCamera({
    viewport: node, view: { width, height }, image: view, focus: points, focusKey: `${view.id}-${x}-${y}-${zoom}`, insets, cover,
  })
  useImperativeHandle(handle, () => ({ zoomIn, zoomOut, refit }))

  const centreX = (insets.left + width - insets.right) / 2
  const centreY = (insets.top + height - insets.bottom) / 2
  const shot: Shot = {
    view,
    scale: camera.scale,
    clear: {
      left: camera.x + (insets.left - centreX) / camera.scale,
      right: camera.x + (width - insets.right - centreX) / camera.scale,
      top: camera.y + (insets.top - centreY) / camera.scale,
      bottom: camera.y + (height - insets.bottom - centreY) / camera.scale,
    },
  }

  return (
    <div
      ref={ref}
      role="region"
      aria-label={label}
      tabIndex={interactive ? 0 : -1}
      {...(interactive ? handlers : {})}
      className={`absolute inset-0 overflow-hidden select-none focus-visible:outline-offset-[-6px] ${interactive ? 'cursor-grab touch-none active:cursor-grabbing' : 'pointer-events-none'}`}
    >
      <div className={`absolute inset-0 ${drift ? 'ps-shot-drift' : ''}`}>
        <div
          className="ps-camera absolute top-0 left-0"
          data-animate={camera.animate}
          style={{ width: view.width, height: view.height, transform, '--ps-map-scale': camera.scale / markerSize, visibility: width ? 'visible' : 'hidden' } as CSSProperties}
        >
          <img src={view.image.src} srcSet={view.image.srcSet} sizes="(min-width: 48rem) 2400px, 1200px" width={view.width} height={view.height} alt={view.image.alt} draggable={false} className="block size-full max-w-none" />
          {view.bare && <img src={bare ? view.bare : undefined} alt="" aria-hidden="true" draggable={false} className="absolute inset-0 size-full max-w-none transition-opacity duration-700" style={{ opacity: bare ? 1 : 0 }} />}
          {view.dusk && dusk > 0 && <img src={view.dusk} alt="" aria-hidden="true" draggable={false} className="absolute inset-0 size-full max-w-none" style={{ opacity: dusk }} />}
          {!view.dusk && dusk > 0 && <div className="ps-dusk-grade absolute inset-0" style={{ opacity: dusk }} />}
          {view.wide && view.id !== 'isometric' && (
            <div className="pointer-events-none absolute inset-0" aria-hidden="true">
              <div className="ps-campus-haze absolute inset-0" style={{ opacity: 1 - dusk * 0.75 }} />
              <div className="absolute inset-0" style={{ opacity: 1 - dusk * 0.45 }}>
                <Cloud className="top-[3%] left-[2%] w-[20%] opacity-90" distance={60} />
                <Cloud shape="small" className="top-[1%] left-[33%] w-[11%] opacity-75" offset={12} distance={-50} />
                <Cloud className="top-[4%] right-[3%] w-[19%] opacity-90" offset={7} distance={-70} />
                <Cloud className="bottom-[2%] left-[3%] w-[21%] opacity-90" offset={16} distance={50} />
                <Cloud className="right-[2%] bottom-[1%] w-[23%] opacity-95" offset={3} distance={-60} />
              </div>
            </div>
          )}
          <svg viewBox={`0 0 ${view.width} ${view.height}`} className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden="true">
            {ground?.(shot)}
          </svg>
          {markers?.(shot)}
        </div>
      </div>
    </div>
  )
}
