import { lazy, Suspense, useMemo } from 'react'
import { sceneShare } from './timeline'
import type { Director } from './useDirector'
import { useShowcaseStore } from './useShowcaseStore'
import { webglAvailable } from '../geography/scene3d'
import { WebGLFallback } from '../geography/CampusScene3D'

/** The 3D scene loads lazily: Director Mode's own bundle stays lean. */
const CampusScene3D = lazy(() => import('../geography/CampusScene3D'))

interface CinematicViewportProps {
  director: Director
}

/**
 * Sprint 3 (Checkpoints 3B/3C): the actual interactive 3D campus renderer
 * mounted inside the approved Director Mode interface, as the viewport of
 * the `cinema` scenario. The scene is driven by the Director playhead, not
 * its own clock:
 *
 * - Play/Pause: the playhead moves or freezes; the vehicle, route reveal,
 *   sensor rings and data packets all follow it, so pausing genuinely
 *   pauses every scripted animation.
 * - Next/Previous scene and timeline seek: the playhead jumps; availability
 *   figures are re-derived by the canonical scenario replay
 *   (useDirectorScenario → replayScenarioTo), never by this viewport.
 * - Restart: the scenario store resets to second 0, which remounts the
 *   journey with progress 0; occupancy changes happen exactly once per
 *   replay position because the replay rebuilds canonical state from the
 *   scenario's deterministic baseline.
 * - Leaving the page unmounts the scene; re-entering restarts from the
 *   playhead, so no occupancy change is ever duplicated by remounts.
 *
 * The 2D concept viewport is untouched for the seven original scenarios;
 * the non-WebGL fallback mirrors the campus page.
 */
export function CinematicViewport({ director }: CinematicViewportProps) {
  const { scenario, scene: current, index } = director
  const share = useShowcaseStore((state) => sceneShare(scenario, index, state.time))
  const time = useShowcaseStore((state) => state.time)

  // Route share of the current scene drives the guided vehicle: the driving
  // scene maps the whole 0..1 journey across its length, so the vehicle
  // travels in lockstep with the playhead. The walking scene continues from
  // the arrival: the walk leg is revealed across its scene.
  const driveScene = scenario.scenes.find((item) => item.route?.kind === 'driving')
  const driveIndex = driveScene ? scenario.scenes.indexOf(driveScene) : -1
  const driveShare = useMemo(() => {
    if (!driveScene || driveIndex < 0) return 0
    const from = driveScene.route!.from ?? 0
    const to = driveScene.route!.to ?? 1
    if (index < driveIndex) return from
    if (index > driveIndex) return to
    return from + (to - from) * share
  }, [driveScene, driveIndex, index, share])
  const walkScene = scenario.scenes.find((item) => item.route?.kind === 'walking')
  const walkIndex = walkScene ? scenario.scenes.indexOf(walkScene) : -1
  const walkShare = useMemo(() => {
    if (!walkScene || walkIndex < 0) return 0
    const from = walkScene.route!.from ?? 0
    const to = walkScene.route!.to ?? 1
    if (index < walkIndex) return from
    if (index > walkIndex) return to
    return from + (to - from) * share
  }, [walkScene, walkIndex, index, share])

  // Which facility the guided vehicle currently targets: the recommended
  // area during the drive, the chosen alternative from the full notice on.
  const fullSceneIndex = scenario.scenes.findIndex((item) => item.changes?.[scenario.areaId] === 'full')
  const facilityId = fullSceneIndex >= 0 && index >= fullSceneIndex ? scenario.alternativeId ?? scenario.areaId : scenario.areaId

  // Camera target follows the current scene's focus: destination landmark
  // for search/recommendation, the driving facility during the drive and
  // sensor scenes, the alternative from the full notice, then the landmark
  // again for the walking arrival.
  const focusLandmark = current.route?.kind === 'walking' || index === scenario.scenes.length - 1 ? scenario.destinationId : null
  const focusParkingId = focusLandmark ? null : facilityId

  if (!webglAvailable()) {
    return <div className="absolute inset-0 flex items-center justify-center bg-[#dfe9f2]"><div className="max-w-md"><WebGLFallback /></div></div>
  }

  return (
    <div className="absolute inset-0 bg-[#dfe9f2]">
      <Suspense fallback={
        <div className="flex h-full w-full items-center justify-center" role="status">
          <p className="rounded-full bg-white px-5 py-2.5 text-sm font-bold text-navy shadow-soft">Loading the 3D campus…</p>
        </div>
      }>
        <CampusScene3D
          cinematic={{ driveShare, walkShare, facilityId, startedAt: time }}
          focusLandmark={focusLandmark}
          focusParkingId={focusParkingId}
          viewMode='angled'
          onLandmarkSelect={() => {/* Director Mode scenarios are not interactive-selection driven */}}
        />
      </Suspense>
    </div>
  )
}
