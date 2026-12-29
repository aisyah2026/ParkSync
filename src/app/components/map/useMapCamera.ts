import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import type { MapPoint } from '../../../types/campusMap'

export interface MapInsets {
  top: number
  right: number
  bottom: number
  left: number
}

interface Camera extends MapPoint {
  scale: number
  animate: boolean
}

interface CameraOptions {
  viewport: RefObject<HTMLElement | null>
  view: { width: number; height: number }
  image: { width: number; height: number }
  /** Points that must be visible when the focus changes. */
  focus: MapPoint[]
  /** Changing this moves the camera to the new focus. */
  focusKey: string
  /** Screen edges covered by panels. */
  insets: MapInsets
  maxScale?: number
  /** Do not zoom out past the point where the map fills the screen. */
  fill?: boolean
  /** For artwork with hard edges: the picture always covers the screen, and `zoom` 1 is the closest fit. */
  cover?: { zoom: number }
}

const MAX_SCALE = 1.5
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

/** Pan, zoom and "fit these points" for a flat map image. No geography involved. */
export function useMapCamera({ viewport, view, image, focus, focusKey, insets, maxScale = 0.9, fill = false, cover: covered }: CameraOptions) {
  const [camera, setCamera] = useState<Camera>({ x: image.width / 2, y: image.height / 2, scale: 0.4, animate: false })
  const moved = useRef(false)
  const shownKey = useRef<string | null>(null)
  const pointers = useRef(new Map<number, MapPoint>())
  const dragged = useRef(false)

  const centreX = (insets.left + view.width - insets.right) / 2
  const centreY = (insets.top + view.height - insets.bottom) / 2
  const cover = Math.max(view.width / image.width, view.height / image.height)
  const coverZoom = covered?.zoom
  const minScale = coverZoom ? cover : Math.min(cover, 0.24)

  /** Keeps the edges of the picture off the screen. */
  const settle = useCallback(
    (camera: Camera): Camera => {
      if (!coverZoom || !view.width) return camera
      return {
        ...camera,
        x: clamp(camera.x, centreX / camera.scale, image.width - (view.width - centreX) / camera.scale),
        y: clamp(camera.y, centreY / camera.scale, image.height - (view.height - centreY) / camera.scale),
      }
    },
    [coverZoom, view.width, view.height, centreX, centreY, image.width, image.height],
  )

  const place = useCallback(
    (x: number, y: number, scale: number, animate: boolean) =>
      setCamera(settle({
        x: clamp(x, image.width * 0.14, image.width * 0.86),
        y: clamp(y, image.height * 0.16, image.height * 0.86),
        scale: clamp(scale, minScale, Math.max(minScale, MAX_SCALE)),
        animate,
      })),
    [image.width, image.height, minScale, settle],
  )

  const fit = useCallback(
    (animate: boolean) => {
      if (!view.width || !focus.length) return
      const xs = focus.map((point) => point.x)
      const ys = focus.map((point) => point.y)
      const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
      const margin = view.width < 768 ? 52 : 90
      const room = {
        width: Math.max(120, view.width - insets.left - insets.right - margin * 2),
        height: Math.max(120, view.height - insets.top - insets.bottom - margin * 2),
      }
      const scale = Math.min(maxScale, room.width / Math.max(1, right - left), room.height / Math.max(1, bottom - top))
      place((left + right) / 2, (top + bottom) / 2, coverZoom ? cover * coverZoom : fill ? Math.max(scale, cover * 0.84) : scale, animate)
    },
    [view.width, view.height, focus, insets.left, insets.right, insets.top, insets.bottom, maxScale, fill, cover, coverZoom, place],
  )

  // Follow the focus. A resize refits too, unless the driver has moved the map.
  useEffect(() => {
    if (!view.width) return
    const first = shownKey.current === null
    if (shownKey.current !== focusKey) moved.current = false
    shownKey.current = focusKey
    if (!moved.current) fit(!first)
  }, [focusKey, fit, view.width])

  const zoomBy = useCallback(
    (factor: number, at?: MapPoint, animate = true) => {
      moved.current = true
      setCamera((current) => {
        const scale = clamp(current.scale * factor, minScale, coverZoom ? cover * 4 : MAX_SCALE)
        const pivot = at ?? { x: centreX, y: centreY }
        const keep = 1 / current.scale - 1 / scale
        return settle({
          x: clamp(current.x + (pivot.x - centreX) * keep, image.width * 0.1, image.width * 0.9),
          y: clamp(current.y + (pivot.y - centreY) * keep, image.height * 0.12, image.height * 0.9),
          scale,
          animate,
        })
      })
    },
    [centreX, centreY, image.width, image.height, minScale, cover, coverZoom, settle],
  )

  const panBy = useCallback(
    (dx: number, dy: number, animate = false) => {
      moved.current = true
      setCamera((current) => settle({
        ...current,
        x: clamp(current.x - dx / current.scale, image.width * 0.1, image.width * 0.9),
        y: clamp(current.y - dy / current.scale, image.height * 0.12, image.height * 0.9),
        animate,
      }))
    },
    [image.width, image.height, settle],
  )

  // React attaches wheel listeners as passive, so this one is added by hand.
  useEffect(() => {
    const node = viewport.current
    if (!node) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const box = node.getBoundingClientRect()
      zoomBy(Math.exp(-event.deltaY * 0.0014), { x: event.clientX - box.left, y: event.clientY - box.top }, false)
    }
    node.addEventListener('wheel', onWheel, { passive: false })
    return () => node.removeEventListener('wheel', onWheel)
  }, [viewport, zoomBy])

  const handlers = {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0) return
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
      dragged.current = false
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const last = pointers.current.get(event.pointerId)
      if (!last) return
      const next = { x: event.clientX, y: event.clientY }
      if (!dragged.current && Math.hypot(next.x - last.x, next.y - last.y) < 5) return
      if (!dragged.current) {
        dragged.current = true
        event.currentTarget.setPointerCapture(event.pointerId)
      }
      const others = [...pointers.current].filter(([id]) => id !== event.pointerId).map(([, point]) => point)
      const other = others[0]
      if (other) {
        const box = event.currentTarget.getBoundingClientRect()
        const before = Math.hypot(last.x - other.x, last.y - other.y)
        const after = Math.hypot(next.x - other.x, next.y - other.y)
        zoomBy(after / Math.max(1, before), { x: (next.x + other.x) / 2 - box.left, y: (next.y + other.y) / 2 - box.top }, false)
        panBy((next.x - last.x) / 2, (next.y - last.y) / 2)
      } else {
        panBy(next.x - last.x, next.y - last.y)
      }
      pointers.current.set(event.pointerId, next)
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => { pointers.current.delete(event.pointerId) },
    onPointerCancel: (event: PointerEvent<HTMLElement>) => { pointers.current.delete(event.pointerId) },
    onPointerLeave: (event: PointerEvent<HTMLElement>) => { pointers.current.delete(event.pointerId) },
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.target !== event.currentTarget) return
      const moves: Record<string, () => void> = {
        ArrowLeft: () => panBy(90, 0, true),
        ArrowRight: () => panBy(-90, 0, true),
        ArrowUp: () => panBy(0, 90, true),
        ArrowDown: () => panBy(0, -90, true),
        '+': () => zoomBy(1.35),
        '=': () => zoomBy(1.35),
        '-': () => zoomBy(1 / 1.35),
        '0': () => { moved.current = false; fit(true) },
      }
      const move = moves[event.key]
      if (!move) return
      event.preventDefault()
      move()
    },
  }

  return {
    camera,
    transform: `translate(${centreX - camera.x * camera.scale}px, ${centreY - camera.y * camera.scale}px) scale(${camera.scale})`,
    handlers,
    zoomIn: () => zoomBy(1.45),
    zoomOut: () => zoomBy(1 / 1.45),
    refit: () => { moved.current = false; fit(true) },
    centreOn: (point: MapPoint) => { moved.current = true; place(point.x, point.y, Math.max(camera.scale, 0.55), true) },
  }
}
