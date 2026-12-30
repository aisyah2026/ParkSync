import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useReducedMotion } from '../../hooks/useMediaQuery'
import type { Viewpoint } from '../types'
import { ShotLayer, type ShotLayerProps } from './ShotLayer'

interface CampusViewportProps extends Omit<ShotLayerProps, 'zoom' | 'dusk' | 'bare' | 'drift' | 'interactive' | 'label'> {
  zoom?: number
  dusk?: number
  bare?: boolean
  /** Slow push on the still, to stand in for camera movement. */
  drift?: boolean
  interactive?: boolean
  /** Length of the dissolve between two views, in milliseconds. */
  dissolveMs?: number
  label?: string
}

interface Cut {
  view: Viewpoint
  previous: Viewpoint | null
  count: number
}

/**
 * The campus viewport. It dissolves between rendered camera views and projects
 * routes, markers and effects onto whichever view is showing. In Phase 7 a
 * React Three Fiber canvas replaces `ShotLayer`; the overlays and the
 * interface around it do not need to change.
 */
export function CampusViewport({ view, zoom = 1.06, dusk = 0, bare = false, drift = false, interactive = true, dissolveMs = 1100, label, camera, ...rest }: CampusViewportProps) {
  const reduced = useReducedMotion()
  const [cut, setCut] = useState<Cut>({ view, previous: null, count: 0 })
  const wanted = useRef(view.id)

  // Wait for the picture, so a dissolve never shows an empty frame.
  useEffect(() => {
    wanted.current = view.id
    const image = new Image()
    image.srcset = view.image.srcSet
    image.sizes = '(min-width: 48rem) 2400px, 1200px'
    image.src = view.image.src
    const show = () => {
      if (wanted.current !== view.id) return
      setCut((current) => (current.view.id === view.id ? current : { view, previous: current.view, count: current.count + 1 }))
    }
    image.decode().then(show, show)
  }, [view])

  useEffect(() => {
    if (!cut.previous) return
    const timer = window.setTimeout(() => setCut((current) => (current.count === cut.count ? { ...current, previous: null } : current)), dissolveMs + 120)
    return () => window.clearTimeout(timer)
  }, [cut, dissolveMs])

  const shared = { ...rest, zoom, dusk, bare }
  return (
    <div className="absolute inset-0 overflow-hidden bg-[linear-gradient(180deg,#d5e4fb_0%,#e9f1fd_60%,#d7e5fb_100%)]" style={{ '--ps-dissolve': `${dissolveMs}ms` } as CSSProperties}>
      {cut.previous && (
        <div key={`${cut.previous.id}-${cut.count - 1}`} className="ps-shot-out absolute inset-0" aria-hidden="true" inert>
          <ShotLayer {...shared} view={cut.previous} drift={false} interactive={false} label="" />
        </div>
      )}
      <div key={`${cut.view.id}-${cut.count}`} className={`absolute inset-0 ${cut.previous ? 'ps-shot-in' : ''}`}>
        <ShotLayer
          {...shared}
          view={cut.view}
          drift={drift && !reduced}
          interactive={interactive}
          camera={camera}
          label={label ?? `${cut.view.image.alt} Still camera view. Use the arrow keys to pan and plus or minus to zoom.`}
        />
      </div>
    </div>
  )
}
