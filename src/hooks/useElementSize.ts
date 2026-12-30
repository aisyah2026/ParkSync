import { useCallback, useRef, useState } from 'react'

/**
 * Tracks the rendered size of an element. `ref` is a callback, so an element
 * that is removed and later comes back is measured again. Read the element
 * itself from `node`.
 */
export function useElementSize<T extends HTMLElement>() {
  const node = useRef<T>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const ref = useCallback((element: T) => {
    node.current = element
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => {
      observer.disconnect()
      node.current = null
    }
  }, [])
  return { ref, node, ...size }
}
