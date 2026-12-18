import { useEffect, type RefObject } from 'react'

interface ClickOutsideOptions {
  enabled?: boolean
  onEscape?: () => void
}

/**
 * Listens for clicks outside the referenced element, and optionally for Escape key presses.
 */
export function useClickOutside<T extends HTMLElement = HTMLElement>(
  ref: RefObject<T | null>,
  onClickOutside: (event: MouseEvent | TouchEvent) => void,
  options: ClickOutsideOptions = {}
) {
  const { enabled = true, onEscape } = options

  useEffect(() => {
    if (!enabled) return

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const el = ref.current
      if (!el || el.contains((event.target as Node) || null)) {
        return
      }
      onClickOutside(event)
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && onEscape) {
        onEscape()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    if (onEscape) {
      window.addEventListener('keydown', handleKeyDown)
    }

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      if (onEscape) {
        window.removeEventListener('keydown', handleKeyDown)
      }
    }
  }, [ref, onClickOutside, enabled, onEscape])
}

export default useClickOutside
