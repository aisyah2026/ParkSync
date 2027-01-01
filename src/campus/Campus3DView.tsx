import { lazy, Suspense, useState, type Ref } from 'react'
import { Box, Eye, Map } from 'lucide-react'
import { SceneBoundary, WebGLFallback } from '../geography/SceneGuard'
import { webglAvailable } from '../geography/webgl'
import type { CameraHandle } from './viewport/shot'

/** The 3D scene loads lazily with the campus page. */
const CampusScene3D = lazy(() => import('../geography/CampusScene3D'))

const sceneButton = 'flex min-h-11 items-center gap-2 rounded-full px-3 text-[0.85rem] font-bold transition lg:px-4 lg:text-[0.95rem]'

interface Campus3DViewProps {
  /** Pixels on each side that panels and buttons cover. */
  inset?: { left: number; right: number }
  /** Extra classes for the height of the buttons. */
  buttonsClass?: string
  landmarkId: string | null
  focusParkingId?: string | null
  onSelectLandmark?: (id: string) => void
  onSelectParking?: (id: string) => void
  look?: 'bay' | 'street' | 'aerial' | null
  guide?: { areaId: string; landmarkId: string } | null
  /** Goes to the light view. */
  onClose: () => void
  /** Zoom and recentre buttons of the page. */
  controls?: Ref<CameraHandle>
}

/**
 * The 3D scene of the Interactive Campus page with its own buttons. Leaving it,
 * or a browser without WebGL, leads to the light view of the same campus. Opening or closing
 * it never touches the simulation stores.
 */
export function Campus3DView({ inset = { left: 12, right: 12 }, buttonsClass = '', landmarkId, focusParkingId, onSelectLandmark, onSelectParking, look, guide, onClose, controls }: Campus3DViewProps) {
  const [resetCounter, setResetCounter] = useState(0)
  const [viewMode, setViewMode] = useState<'angled' | 'top'>('angled')
  const [demoJourney, setDemoJourney] = useState(false)
  const webgl = useState(() => webglAvailable())[0]
  const plain = `${sceneButton} ps-panel text-navy hover:shadow-float`
  const active = `${sceneButton} bg-[image:var(--ps-gradient-royal)] text-white shadow-soft`

  if (!webgl) {
    return (
      <div className="h-full w-full" style={{ paddingLeft: inset.left, paddingRight: inset.right }}>
        <WebGLFallback message="The 3D campus needs WebGL, which this browser does not provide or has turned off. The light view shows the same campus and the same simulated parking." onBack={onClose} />
      </div>
    )
  }

  return (
    <div className="relative h-full w-full">
      <SceneBoundary><Suspense fallback={
        <div className="flex h-full w-full items-center justify-center" role="status">
          <p className="rounded-full bg-white px-5 py-2.5 text-sm font-bold text-navy shadow-soft">Loading the 3D campus…</p>
        </div>
      }>
        <CampusScene3D key={resetCounter} focusLandmark={landmarkId} focusParkingId={focusParkingId ?? null} viewMode={viewMode} demoJourney={demoJourney} onLandmarkSelect={onSelectLandmark} onParkingSelect={onSelectParking} look={look} guide={guide} controls={controls} />
      </Suspense></SceneBoundary>

      {/* Scene controls */}
      <div style={inset} className={`absolute z-20 flex flex-wrap gap-2 ${buttonsClass}`}>
        <button type="button" title="Show the light version of the same campus" className={plain} onClick={onClose}><Map size={18} aria-hidden="true" />Light view</button>
        <button type="button" aria-pressed={viewMode === 'angled'} className={plain} onClick={() => setViewMode('angled')}><Box size={18} aria-hidden="true" />Angled</button>
        <button type="button" aria-pressed={viewMode === 'top'} className={plain} onClick={() => setViewMode('top')}><Eye size={18} aria-hidden="true" />Top-down</button>
        {/* A reset also ends the demonstration, with its car and its effects. */}
        <button type="button" className={plain} onClick={() => { setDemoJourney(false); setViewMode('angled'); setResetCounter((k) => k + 1) }}>Reset view</button>
        <button type="button" aria-pressed={demoJourney} className={demoJourney ? active : plain} onClick={() => setDemoJourney((v) => !v)}>Demo journey</button>
      </div>
    </div>
  )
}
