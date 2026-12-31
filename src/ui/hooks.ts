import { useEffect, useRef } from 'react'

/** Runs on every animation frame while active, with seconds since the last one. */
export function useFrame(active: boolean, onFrame: (seconds: number) => void) {
  const latest = useRef(onFrame)
  useEffect(() => {
    latest.current = onFrame
  })
  useEffect(() => {
    if (!active) return
    let last = performance.now()
    let id = requestAnimationFrame(function tick(now) {
      // Cap the gap so returning to a hidden tab doesn't jump ahead.
      latest.current(Math.min(0.1, Math.max(0, (now - last) / 1000)))
      last = now
      id = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(id)
  }, [active])
}

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
