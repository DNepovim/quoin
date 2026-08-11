import { useEffect, useLayoutEffect, useRef } from 'react'
import { injectPlaceholderStyle } from '../canvas/head'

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
 *
 * The hook owns the element's text content when active:
 * - Seeds text from `value` via useLayoutEffect (before paint)
 * - NEVER overwrites text while the element is focused (focus guard) → no caret jump
 *
 * `placeholder` is painted by CSS while the element is empty, so an unfilled
 * field stays visible and clickable without putting stand-in text in the store.
 */
export function useInlineEditable(
  active: boolean,
  value: string,
  onChange: (text: string) => void,
  placeholder?: string,
): InlineEditable {
  const elRef = useRef<HTMLElement | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  // Stable callback ref — identity never changes across renders.
  const refCb = useRef((el: HTMLElement | null) => {
    elRef.current = el
  }).current

  // Effect 1: wire/unwire contenteditable and input listener
  useEffect(() => {
    const el = elRef.current
    if (!el || !active) return

    el.setAttribute('contenteditable', 'true')

    const handleInput = () => {
      // contentEditable leaves a stray <br> behind when the last character is
      // deleted; clearing it restores :empty so the placeholder comes back.
      if (el.textContent === '') el.innerHTML = ''
      onChangeRef.current(el.textContent ?? '')
    }

    el.addEventListener('input', handleInput)

    return () => {
      el.removeEventListener('input', handleInput)
      el.removeAttribute('contenteditable')
    }
  }, [active])

  // Effect 1b: the placeholder rule lives in whichever document the element
  // ended up in — the canvas iframe, not the admin's.
  useEffect(() => {
    const el = elRef.current
    if (!el || !active || !placeholder) return
    injectPlaceholderStyle(el.ownerDocument)
    el.setAttribute('data-quoin-placeholder', placeholder)
    return () => el.removeAttribute('data-quoin-placeholder')
  }, [active, placeholder])

  // Effect 2: seed initial text and sync external value changes,
  // but NEVER overwrite while the user is focused (typing) → no caret jump.
  useLayoutEffect(() => {
    if (!active) return
    const el = elRef.current
    if (!el) return
    if (document.activeElement !== el && el.textContent !== value) {
      el.textContent = value
    }
  }, [active, value])

  return { ref: refCb }
}
