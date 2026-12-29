import { create } from 'zustand'

export type AreaChange = 'full' | 'unverified'
export type ScreenState = 'loading' | 'no-parking' | 'no-location' | 'error'

interface DesignPreviewStore {
  /** The area whose reading is replaced for the preview. One at a time, so other areas stay on offer. */
  changes: Record<string, AreaChange>
  /** The area that the open notice is about. */
  notice: { areaId: string; change: AreaChange } | null
  screenState: ScreenState | null
  announceChange: (areaId: string, change: AreaChange) => void
  closeNotice: () => void
  showScreenState: (state: ScreenState | null) => void
  reset: () => void
}

/**
 * Temporary. Lets a reviewer trigger the full, unverified and system states by
 * hand during the design stage. It holds switches only and never changes
 * occupancy by itself. Remove it when the simulation engine (Part 6B) and the
 * sensor scenarios (Part 8A) can raise these states.
 */
export const useDesignPreviewStore = create<DesignPreviewStore>()((set) => ({
  changes: {},
  notice: null,
  screenState: null,
  announceChange: (areaId, change) =>
    set({ changes: { [areaId]: change }, notice: { areaId, change }, screenState: null }),
  closeNotice: () => set({ notice: null }),
  showScreenState: (screenState) => set({ screenState, notice: null }),
  reset: () => set({ changes: {}, notice: null, screenState: null }),
}))
