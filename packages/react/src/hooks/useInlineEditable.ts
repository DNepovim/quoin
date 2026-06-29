import { useEffect, useRef, type RefObject } from 'react'

export interface InlineEditable {
  ref: RefObject<HTMLElement | null>
}

/**
 * contentEditable wiring for a single inline-text element.
 * Always calls its hooks; editing is gated by `active` (so callers stay
 * rules-of-hooks-safe). When active, the attached element becomes editable
 * and `onChange` fires with its text on each edit.
 *
 * Uses setAttribute('contenteditable', 'true') rather than the React prop so
 * that jsdom's getAttribute reflects it correctly in tests, and to avoid
 * React's "contentEditable contains children managed by React" warning.
 */
export function useInlineEditable(
  active: boolean,
  onChange: (text: string) => void,
): InlineEditable {
  const ref = useRef<HTMLElement | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  useEffect(() => {
    const el = ref.current
    if (!el || !active) return

    el.setAttribute('contenteditable', 'true')

    const handleInput = () => {
      onChangeRef.current(el.textContent ?? '')
    }

    el.addEventListener('input', handleInput)

    return () => {
      el.removeEventListener('input', handleInput)
      el.removeAttribute('contenteditable')
    }
  }, [active])

  return { ref }
}
