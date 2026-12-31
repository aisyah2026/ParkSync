import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { findDestination, useParkingOption, useParkingOptions } from '../../../hooks/useParkingData'
import { useParkSyncStore } from '../../../stores/useParkSyncStore'
import { useParkingArrivalStore } from '../../../stores/useParkingArrivalStore'
import { useNotificationStore } from '../../../stores/useNotificationStore'

/** The trip described by the address, mirrored into the shared store. */
export function useJourney() {
  const { destinationId, areaId } = useParams()
  const destination = findDestination(destinationId)
  const options = useParkingOptions(destination?.id)
  const option = useParkingOption(destination?.id, areaId)
  const area = option?.area

  useEffect(() => {
    const store = useParkSyncStore.getState()
    if (destination && store.destinationId !== destination.id) {
      // A new journey (Phase 6D section 2B): the arrival guard and journey
      // notifications of the previous attempt never carry across, so a later
      // journey — even to the same facility — can complete cleanly.
      store.setDestination(destination)
      useParkingArrivalStore.getState().reset()
      useNotificationStore.getState().reset()
    }
    if (area && useParkSyncStore.getState().parkingZoneId !== area.id) store.setParkingZone(area)
  }, [destination, area])

  const bayId = useParkSyncStore((state) => state.parkingBayId)
  // A bay that filled up or lost its reading since it was chosen no longer counts.
  const bay = area?.layout?.sections
    .flatMap((section) => section.rows.flat())
    .find((item) => item.id === bayId && item.status === 'available') ?? null

  return { destination, options, option, area, bay }
}
