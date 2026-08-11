import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { RichtextCommand } from './commands'
import { placeMenu, type MenuPlacement } from './placement'

interface SlashMenuProps {
  items: RichtextCommand[]
  index: number
  /** Caret rect in the editor document's viewport coordinates. */
  rect: DOMRect | null
  onSelect: (index: number) => void
  onHover: (index: number) => void
}

const PANEL: React.CSSProperties = {
  position: 'fixed',
  zIndex: 50,
  minWidth: '14rem',
  overflowY: 'auto',
  border: '1px solid #cccccc',
  background: '#ffffff',
  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.12)',
  padding: 0,
  margin: 0,
  listStyle: 'none',
  color: '#1a1a1a',
}

const OPTION: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.5rem',
  padding: '0.375rem 0.625rem',
  cursor: 'pointer',
  fontSize: '0.875rem',
  lineHeight: 1.4,
}

/**
 * The slash command list.
 *
 * Positioned `fixed` against the caret rect, which is already in the editor
 * document's viewport coordinates — so this works unchanged in the admin form
 * and inside the canvas iframe, where the menu renders into the iframe's own
 * document (spec §8).
 */
export function SlashMenu({ items, index, rect, onSelect, onHover }: SlashMenuProps) {
  const listId = useId()
  const ref = useRef<HTMLUListElement>(null)
  const reduceMotion = useReducedMotion()
  const [placement, setPlacement] = useState<MenuPlacement | null>(null)

  // Measured before paint, so the menu is never seen in the wrong place. The
  // viewport is the editor's own document — inside the canvas that is the
  // iframe, which clips its overflow, so a menu overhanging the last line is
  // genuinely cut in half rather than merely scrolled past.
  useLayoutEffect(() => {
    const element = ref.current
    const view = element?.ownerDocument.defaultView
    if (!element || !view || !rect) return
    setPlacement(
      placeMenu(
        rect,
        { height: element.scrollHeight, width: element.offsetWidth },
        { height: view.innerHeight, width: view.innerWidth },
      ),
    )
  }, [rect, items.length])

  // Keep the highlighted item in view when the keyboard walks past the edge.
  useEffect(() => {
    ref.current?.querySelectorAll('li')[index]?.scrollIntoView?.({ block: 'nearest' })
  }, [index])

  if (!rect) return null

  const optionId = (i: number) => `${listId}-option-${i}`

  return (
    <AnimatePresence>
      <motion.ul
        ref={ref}
        id={listId}
        role="listbox"
        aria-label="Insert block"
        aria-activedescendant={items.length ? optionId(index) : undefined}
        initial={reduceMotion ? false : { opacity: 0, y: -2 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduceMotion ? undefined : { opacity: 0, y: -2 }}
        transition={{ duration: 0.15, ease: 'easeInOut' }}
        style={{
          ...PANEL,
          // Falls back to below until measured; the layout effect corrects it
          // before the browser paints.
          left: placement?.left ?? rect.left,
          top: placement?.above ? undefined : (placement?.top ?? rect.bottom + 4),
          bottom: placement?.above ? placement.bottom : undefined,
          maxHeight: placement?.maxHeight,
        }}
      >
        {items.length === 0 ? (
          <li style={{ ...OPTION, cursor: 'default', color: '#767676' }}>No blocks found</li>
        ) : (
          items.map((command, i) => (
            <li
              key={command.id}
              id={optionId(i)}
              role="option"
              aria-selected={i === index}
              onMouseEnter={() => onHover(i)}
              // mousedown, not click: click lands after the editor has already
              // lost the selection the command needs to act on.
              onMouseDown={(event) => {
                event.preventDefault()
                onSelect(i)
              }}
              onClick={() => onSelect(i)}
              style={{ ...OPTION, background: i === index ? '#eef2ec' : 'transparent' }}
            >
              <span style={{ display: 'inline-flex', color: '#767676' }}>{command.icon}</span>
              {command.title}
            </li>
          ))
        )}
      </motion.ul>
    </AnimatePresence>
  )
}
