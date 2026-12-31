import { lazy, Suspense, useState, useEffect } from 'react'
import { Box, Map as MapIcon, Orbit, Eye } from 'lucide-react'
import { webglAvailable } from '../geography/scene3d'

/** The 3D scene loads lazily with the campus page. */
const CampusScene3D = lazy(() => import('../geography/CampusScene3D'))

const sceneButton = 'flex min-h-11 items-center gap-2 rounded-full px-4 text-[0.95rem] font-bold transition'

/**
 * View switcher + lazy 3D scene mount for the Interactive Campus page
 * (Phase 7B.1 §7). The conceptual 2D map remains the fallback: when WebGL
 * is unavailable, or the driver picks "Map", the existing CampusViewport
 * renders unchanged. Opening or closing the 3D scene never touches the
 * simulation stores — availability labels read the projection reactively.
 */
export function Campus3DView({ landmarkId, focusParkingId, onSelectLandmark }: { landmarkId: string | null; focusParkingId?: string | null; onSelectLandmark?: (id: string) => void }) {
  const [view3d, setView3d] = useState(true)
  const [resetCounter, setResetCounter] = useState(0)
  const [viewMode, setViewMode] = useState<'angled' | 'top'>('angled')
  const [demoJourney, setDemoJourney] = useState(false)
  const webgl = useState(() => webglAvailable())[0]

  const [sceneError, setSceneError] = useState<string | null>(null)
  useEffect(() => {
    if (!view3d || !webgl) return
    const onError = (event: ErrorEvent) => { setSceneError(String(event.message) + ' | ' + String(event.filename ?? '').slice(-60) + ':' + String(event.lineno ?? '')) }
    window.addEventListener('error', onError)
    return () => window.removeEventListener('error', onError)
  }, [view3d, webgl])
  if (sceneError) {
    return <div className="p-6"><p className="font-bold text-rose">3D scene error:</p><p className="text-sm text-ink">{sceneError}</p></div>
  }
  if (!view3d) {
    return (
      <div className="flex h-full w-full items-end justify-start p-3">
        <button type="button" className={`${sceneButton} ps-panel shadow-soft hover:shadow-float`} onClick={() => setView3d(true)}>
          <Box size={19} className="text-royal" aria-hidden="true" />3D campus
        </button>
      </div>
    )
  }

  return (
    <div className="relative h-full w-full">
      {webgl ? (
        <Suspense fallback={
          <div className="flex h-full w-full items-center justify-center" role="status">
            <p className="rounded-full bg-white px-5 py-2.5 text-sm font-bold text-navy shadow-soft">Loading the 3D campus…</p>
          </div>
        }>
          <CampusScene3D key={resetCounter} focusLandmark={landmarkId} focusParkingId={focusParkingId ?? null} viewMode={viewMode} demoJourney={demoJourney} onLandmarkSelect={onSelectLandmark} />
        </Suspense>
      ) : (
        <div className="h-full w-full p-3">
          <div className="ps-panel rounded-card p-4 text-sm text-ink">3D view needs WebGL, which this browser does not provide. Use the 2D campus map instead.</div>
        </div>
      )}

      {/* Scene controls */}
      <div className="absolute left-3 top-[calc(var(--ps-appbar)+1.5rem)] z-40 flex flex-wrap gap-2">
        <button type="button" aria-pressed={view3d} className={`${sceneButton} ${view3d ? 'bg-[image:var(--ps-gradient-royal)] text-white shadow-soft' : 'ps-panel text-navy hover:shadow-soft'}`} onClick={() => setView3d((v) => !v)}>
          {view3d ? <><Orbit size={19} aria-hidden="true" />3D campus</> : <><MapIcon size={19} aria-hidden="true" />2D map</>}
        </button>
        {view3d && (
          <>
            <button type="button" aria-pressed={viewMode === 'angled'} className={`${sceneButton} ps-panel text-navy hover:shadow-float`} onClick={() => setViewMode('angled')}>
              <Box size={18} aria-hidden="true" />Angled
            </button>
            <button type="button" aria-pressed={viewMode === 'top'} className={`${sceneButton} ps-panel text-navy hover:shadow-float`} onClick={() => setViewMode('top')}>
              <Eye size={18} aria-hidden="true" />Top-down
            </button>
            <button type="button" className={`${sceneButton} ps-panel text-navy hover:shadow-float`} onClick={() => setResetCounter((k: number) => k + 1)}>
              Reset view
            </button>
            <button type="button" aria-pressed={demoJourney} className={`${sceneButton} ${demoJourney ? 'bg-[image:var(--ps-gradient-royal)] text-white shadow-soft' : 'ps-panel text-navy hover:shadow-float'}`} onClick={() => setDemoJourney((v) => !v)}>
              Demo journey
            </button>
          </>
        )}
      </div>
      {!webgl && (
        <div className="absolute right-3 top-3 z-10">
          <button type="button" className={`${sceneButton} ps-panel text-navy`} onClick={() => setView3d(false)}>
            <MapIcon size={19} aria-hidden="true" />Back to the 2D map
          </button>
        </div>
      )}
    </div>
  )
}
