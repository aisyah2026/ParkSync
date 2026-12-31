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
  // The opening shows the campus. A walk shows the destination, and other scenes the place they talk about.
  const parkingId = scene.route?.kind === 'walking' ? null : scene.areaId ?? null
  const landmarkId = parkingId || index === 0 ? null : scenario.destinationId
  return (
    <CampusScene3D
      cinematic={travelAt(scenario, index, sceneShare(scenario, index, time), time)}
      focusLandmark={landmarkId}
      focusParkingId={parkingId}
      viewMode="angled"
      onLandmarkSelect={ignoreSelection}
    />
  )
}
