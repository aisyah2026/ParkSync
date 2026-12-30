import { useSyncExternalStore } from 'react'

export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
  )
}

/** The map screens use side panels from this width, and bottom sheets below it. */
export const useSidePanels = () => useMediaQuery('(min-width: 48rem)')
export const useWideStage = () => useMediaQuery('(min-width: 80rem)')
export const useReducedMotion = () => useMediaQuery('(prefers-reduced-motion: reduce)')
