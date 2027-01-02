import { lazy, Suspense } from 'react'
import { SceneBoundary, WebGLFallback } from '../geography/SceneGuard'
import { webglAvailable } from '../geography/webgl'
import type { Director } from './useDirector'

/** The 3D scene loads lazily: Director Mode's own bundle stays lean. */
const CinematicCampus = lazy(() => import('./CinematicCampus'))

/**
 * The interactive 3D campus as the viewport of the `cinema` scenario. The
 * Director playhead drives it: the car, the route, the walker and the sensor
 * effects are all worked out from the current position (`travelAt`), so pause
 * stops them and a seek always gives the same picture. Occupancy comes from the
 * canonical scenario replay, never from here. `isolate` keeps the 3D labels behind the phone and panels.
 */
export function CinematicViewport({ director }: { director: Director }) {
  if (!webglAvailable()) {
    return <div className="absolute inset-0 flex items-center justify-center bg-[#dfe9f2]"><div className="max-w-md"><WebGLFallback /></div></div>
  }
  return (
    <div className="absolute inset-0 isolate bg-[#dfe9f2]">
      <SceneBoundary>
        <Suspense fallback={
          <div className="flex h-full w-full items-center justify-center" role="status">
            <p className="rounded-full bg-white px-5 py-2.5 text-sm font-bold text-navy shadow-soft">Loading the 3D campus…</p>
          </div>
        }>
          <CinematicCampus director={director} />
        </Suspense>
      </SceneBoundary>
    </div>
  )
}
