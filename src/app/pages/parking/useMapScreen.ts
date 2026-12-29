import { useOutletContext } from 'react-router-dom'
import type { SheetSnap } from '../../components/overlay/sheet'

/** What the map layout shares with the panel on top of it. */
export interface MapScreenContext {
  snap: SheetSnap
  setSnap: (snap: SheetSnap) => void
  highlight: (areaId: string | null) => void
  /** Reserves room along the bottom of the map for a floating panel. */
  setBottomPanel: (height: number) => void
}

export const useMapScreen = () => useOutletContext<MapScreenContext>()
