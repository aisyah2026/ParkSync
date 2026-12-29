import { useEffect, useRef } from 'react'

/** Seconds of preview time, held in a ref so moving things do not re-render the page. */
export function useSceneClock(running: boolean, speed = 1) {
  const time = useRef(20)
  useEffect(() => {
    if (!running) return
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      time.current += Math.min(0.1, (now - last) / 1000) * speed
      last = now
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [running, speed])
  return time
}
