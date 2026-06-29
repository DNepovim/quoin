import { useRef, type RefObject } from 'react'
import { useEditable } from 'use-editable'

export interface InlineEditable {
  ref: RefObject<HTMLElement | null>
}

/**
 * contentEditable wiring for a single inline-text element.
 * Always calls its hooks; editing is gated by `active` (so callers stay
 * rules-of-hooks-safe). When active, the attached element becomes editable
 * and `onChange` fires with its text on each edit.
 */
export function useInlineEditable(
  active: boolean,
  onChange: (text: string) => void,
): InlineEditable {
  const ref = useRef<HTMLElement | null>(null)
  useEditable(ref, (text) => onChange(text), { disabled: !active })
  return { ref }
}
