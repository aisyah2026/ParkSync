import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { destinations, findDestination, useParkingAreas } from '../hooks/useParkingData'
import { nearbyAreas } from '../data/demo/nearby'
import { areaView, landmarkView, viewpoint } from './data/viewpoints'
import type { CampusViewMode } from './types'
import { viewModes } from './viewModes'

/**
 * What the campus is looking at. It lives in the address, so a view can be
 * linked, refreshed and left with the Back button. Looking around never changes
 * the driver's chosen destination.
 */
export function useCampusExplorer() {
  const [params, setParams] = useSearchParams()
  const areas = useParkingAreas()
  const mode: CampusViewMode = viewModes.find((item) => item.id === params.get('view'))?.id ?? 'overview'
  const landmark = findDestination(params.get('landmark') ?? undefined) ?? destinations[3]!
  const near = nearbyAreas[landmark.id] ?? []
  const area = areas.find((item) => item.id === `demo-${params.get('area')}`) ?? areas.find((item) => item.id === near.find((id) => !id.includes('moto')))!

  const go = useCallback(
    (next: { mode?: CampusViewMode; landmark?: string; area?: string }) =>
      setParams((current) => {
        const params = new URLSearchParams(current)
        if (next.mode === 'overview') params.delete('view')
        else if (next.mode) params.set('view', next.mode)
        if (next.landmark) {
          params.set('landmark', next.landmark)
          params.delete('area')
        }
        if (next.area) params.set('area', next.area.replace('demo-', ''))
        return params
      }),
    [setParams],
  )

  const view = viewpoint(
    mode === 'landmark' ? landmarkView(landmark.id)
      : mode === 'parking' ? areaView(area.id)
        : mode === 'route' ? 'overview'
          : mode,
  )
  return { mode, landmark, area, areas, view, go }
}

export type CampusExplorer = ReturnType<typeof useCampusExplorer>
