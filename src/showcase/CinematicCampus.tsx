import { useMemo } from 'react'
import { destinations } from '../data/demo/destinations'
import CampusScene3D from '../geography/CampusScene3D'
import { cameraAt, veilAt } from './cinematicCamera'
import { travelAt } from './cinematicTravel'
import { sceneShare } from './timeline'
import type { Director } from './useDirector'
import { useShowcaseStore } from './useShowcaseStore'

/** Scenario scenes are not chosen by clicking a building. */
const ignoreSelection = () => undefined

/** The 3D campus at the current playhead. In its own file, so the map data loads only for this scenario. */
export default function CinematicCampus({ director }: { director: Director }) {
  const { scenario, scene, index, playing } = director
  const time = useShowcaseStore((state) => state.time)
  // A scene names the place it shows. Without one, the camera follows the driver or shows the whole campus.
  const target = scene.shot.target
  const isLandmark = !!target && destinations.some((item) => item.id === target)
  const pose = useMemo(() => cameraAt(scenario, index, time), [scenario, index, time])
  return (
    <>
    <CampusScene3D
      cinematic={travelAt(scenario, index, sceneShare(scenario, index, time), time)}
      focusLandmark={isLandmark ? target : null}
      focusParkingId={isLandmark ? null : target ?? null}
      pose={pose}
      viewMode="angled"
      onLandmarkSelect={ignoreSelection}
    />
    {/* Cuts to a far place pass through cloud. Only while playing, so a paused picture is never covered. */}
    <div className="pointer-events-none absolute inset-0 z-20 bg-[#eef5fd]" style={{ opacity: playing ? veilAt(scenario, time) : 0 }} aria-hidden />
    </>
  )
}
