import { useEffect, useRef } from 'react'

interface InlineEditable {
  ref: (el: HTMLElement | null) => void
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
 *
 * Returns a callback ref (stable identity) so it is assignable to any
 * element's `Ref<T>` via function-parameter contravariance — meaning
 * `<h1 {...field} />` compiles without any cast.
 */
export function useInlineEditable(
  active: boolean,
  onChange: (text: string) => void,
): InlineEditable {
  const elRef = useRef<HTMLElement | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  // Stable callback ref — identity never changes across renders.
  const refCb = useRef((el: HTMLElement | null) => {
    elRef.current = el
  }).current

  useEffect(() => {
    const el = elRef.current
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

  return { ref: refCb }
}
