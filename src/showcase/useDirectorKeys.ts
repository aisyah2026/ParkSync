import { useEffect } from 'react'
import type { Director } from './useDirector'
import { useShowcaseStore } from './useShowcaseStore'

/** Space plays, arrows change scene, R restarts, Escape leaves presenting or recording. */
export function useDirectorKeys({ toggle, step, restart }: Director, leave: () => void) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const editing = useShowcaseStore.getState().stage === 'edit'
      if (event.key === 'Escape' && !editing) return leave()
      const target = event.target as HTMLElement
      // Leave keys to whatever control has focus. The viewport uses the arrows to pan.
      if (target.closest('input, select, button, a, [role="region"]') && !(event.key.toLowerCase() === 'r' && !target.closest('select'))) return
      const action = { ' ': toggle, ArrowRight: () => step(1), ArrowLeft: () => step(-1), r: restart, R: restart }[event.key]
      if (!action) return
      event.preventDefault()
      action()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [toggle, step, restart, leave])
}
