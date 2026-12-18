import { useState, useEffect } from 'react'

/**
 * Tracks whether the user has scrolled beyond a specified Y threshold.
 */
export function useScrolled(threshold: number = 12): boolean {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > threshold)
    }

    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [threshold])

  return scrolled
}

export default useScrolled
