import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

/** Message in place of the 3D view, with a way to try again when that can help. */
export function WebGLFallback({ message, onRetry, onBack }: { message?: string; onRetry?: () => void; onBack?: () => void }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-card bg-[#e6edf5] p-8 text-center" role="status">
      <p className="font-heading text-lg font-extrabold text-navy">3D view unavailable</p>
      <p className="max-w-sm text-sm leading-relaxed text-ink">{message ?? 'Your browser does not support WebGL, so the interactive 3D campus cannot be shown here. The 2D campus map remains available.'}</p>
      {onRetry && <button type="button" onClick={onRetry} className="min-h-11 rounded-full bg-[image:var(--ps-gradient-royal)] px-6 font-bold text-white shadow-soft">Try again</button>}
      {onBack && <button type="button" onClick={onBack} className="min-h-11 rounded-full bg-[image:var(--ps-gradient-royal)] px-6 font-bold text-white shadow-soft">Back to the 2D campus</button>}
    </div>
  )
}

/** Catches a failed download or an error inside the 3D scene, so the rest of the page keeps working. */
export class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  override render() {
    // A failed download is remembered by the browser, so trying again means loading the page again.
    return this.state.failed
      ? <WebGLFallback message="The 3D campus could not be loaded." onRetry={() => window.location.reload()} />
      : this.props.children
  }
}

const RESTORE_WAIT = 2000
const MAX_RESTARTS = 2

/**
 * Keeps the canvas alive. Two things can leave an empty view:
 * the browser never reports the size of the container, so the canvas stays at
 * 300 by 150; or the browser takes the graphics context away. The first is
 * repaired by measuring again, the second by starting a new canvas.
 */
export function SceneGuard({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null)
  const [run, setRun] = useState(0)
  const [lost, setLost] = useState(false)

  useEffect(() => {
    const check = () => {
      const box = frame.current
      const canvas = box?.querySelector('canvas')
      if (!box || !canvas || box.clientWidth === 0 || box.clientHeight === 0) return
      if (Math.abs(canvas.clientWidth - box.clientWidth) > 2 || Math.abs(canvas.clientHeight - box.clientHeight) > 2) window.dispatchEvent(new Event('resize'))
    }
    const timer = window.setInterval(check, 500)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const box = frame.current
    if (!box) return
    let timer = 0
    const onLost = (event: Event) => {
      event.preventDefault()
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (run < MAX_RESTARTS) setRun(run + 1)
        else setLost(true)
      }, RESTORE_WAIT)
    }
    const onRestored = () => window.clearTimeout(timer)
    // These events do not bubble, so listen on the way down.
    box.addEventListener('webglcontextlost', onLost, true)
    box.addEventListener('webglcontextrestored', onRestored, true)
    return () => {
      window.clearTimeout(timer)
      box.removeEventListener('webglcontextlost', onLost, true)
      box.removeEventListener('webglcontextrestored', onRestored, true)
    }
  }, [run, lost])

  const retry = useCallback(() => { setLost(false); setRun(0) }, [])
  if (lost) return <WebGLFallback message="The browser stopped the 3D view. Closing other tabs can help." onRetry={retry} />
  return <div ref={frame} className="h-full w-full"><div key={run} className="relative h-full w-full">{children}</div></div>
}
