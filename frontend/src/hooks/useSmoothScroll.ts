import { useEffect } from 'react'
import Lenis from 'lenis'

interface SmoothScrollOptions {
  duration?: number
  touchMultiplier?: number
  smoothWheel?: boolean
}

/**
 * Initializes and manages a Lenis smooth-scrolling instance on the document.
 */
export function useSmoothScroll(options: SmoothScrollOptions = {}) {
  const {
    duration = 1.15,
    touchMultiplier = 1.5,
    smoothWheel = true,
  } = options

  useEffect(() => {
    const lenis = new Lenis({
      duration,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel,
      touchMultiplier,
    })

    let frameId: number
    function raf(time: number) {
      lenis.raf(time)
      frameId = requestAnimationFrame(raf)
    }
    frameId = requestAnimationFrame(raf)

    return () => {
      cancelAnimationFrame(frameId)
      lenis.destroy()
    }
  }, [duration, touchMultiplier, smoothWheel])
}

export default useSmoothScroll
