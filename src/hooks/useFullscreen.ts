import { useCallback, useEffect, useState, type RefObject } from 'react'

/** Fullscreen for one element. `supported` is false on browsers without it, such as Safari on iPhone. */
export function useFullscreen(target: RefObject<HTMLElement | null>) {
  const [active, setActive] = useState(false)
  useEffect(() => {
    const update = () => setActive(document.fullscreenElement !== null)
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  const enter = useCallback(async () => {
    try {
      if (!document.fullscreenElement) await target.current?.requestFullscreen()
    } catch { /* The browser refused. The page works the same without it. */ }
  }, [target])
  const exit = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
    } catch { /* Already closed. */ }
  }, [])
  return { active, supported: document.fullscreenEnabled, enter, exit, toggle: () => (document.fullscreenElement ? exit() : enter()) }
}

