import { destinations } from '../data/demo/destinations'
import CampusScene3D from '../geography/CampusScene3D'
import { travelAt } from './cinematicTravel'
import { sceneShare } from './timeline'
import type { Director } from './useDirector'
import { useShowcaseStore } from './useShowcaseStore'

/** Scenario scenes are not chosen by clicking a building. */
const ignoreSelection = () => undefined

/** The 3D campus at the current playhead. In its own file, so the map data loads only for this scenario. */
export default function CinematicCampus({ director }: { director: Director }) {
  const { scenario, scene, index } = director
  const time = useShowcaseStore((state) => state.time)
  // A scene names the place it shows. Without one, the camera follows the driver or shows the whole campus.
  const target = scene.shot.target
  const isLandmark = !!target && destinations.some((item) => item.id === target)
  return (
    <CampusScene3D
      cinematic={travelAt(scenario, index, sceneShare(scenario, index, time), time)}
      focusLandmark={isLandmark ? target : null}
      focusParkingId={isLandmark ? null : target ?? null}
      viewMode="angled"
      onLandmarkSelect={ignoreSelection}
    />
  )
}
