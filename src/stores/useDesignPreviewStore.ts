import { create } from 'zustand'

export type ScreenState = 'loading' | 'no-parking' | 'no-location' | 'error'

interface DesignPreviewStore {
  screenState: ScreenState | null
  showScreenState: (state: ScreenState | null) => void
  reset: () => void
}

/**
 * Interface-state demonstration store (Phase 6C): shows how the screens look
 * while loading or offline. The occupancy previews this store used to hold
 * were removed — full and unverified notices are raised by the live
 * simulation through the journey notification watcher, so no hardcoded
 * parking state can shadow canonical availability.
 */
export const useDesignPreviewStore = create<DesignPreviewStore>()((set) => ({
  screenState: null,
  showScreenState: (screenState) => set({ screenState }),
  reset: () => set({ screenState: null }),
}))
