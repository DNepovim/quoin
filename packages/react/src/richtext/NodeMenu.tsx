import { motion, useReducedMotion } from 'motion/react'
import { useLayoutEffect, useRef, useState } from 'react'
import { NODE_ACTIONS, TURN_INTO_COMMANDS, type RichtextCommand } from './commands'
import { placeMenu, type MenuPlacement } from './placement'

interface NodeMenuProps {
  /** The handle's rect, in the editor document's viewport coordinates. */
  rect: DOMRect
  onRun: (command: RichtextCommand) => void
  onClose: () => void
}

const PANEL: React.CSSProperties = {
  position: 'fixed',
  zIndex: 50,
  minWidth: '12rem',
  overflowY: 'auto',
  border: '1px solid #cccccc',
  background: '#ffffff',
  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.12)',
  padding: 0,
  margin: 0,
  color: '#1a1a1a',
}

const ITEM: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.5rem',
  width: '100%',
  padding: '0.375rem 0.625rem',
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  fontSize: '0.875rem',
  font: 'inherit',
  textAlign: 'left',
}

const HEADING: React.CSSProperties = {
  padding: '0.375rem 0.625rem 0.25rem',
  fontSize: '0.6875rem',
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  color: '#767676',
}

/**
 * The menu behind the node handle: convert the node, or act on it as a whole.
 *
 * Built from the same registry the slash menu uses, so the two cannot drift
 * apart, and positioned with the same helper, so there is one piece of
 * iframe-aware placement logic rather than two.
 */
export function NodeMenu({ rect, onRun, onClose }: NodeMenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  const reduceMotion = useReducedMotion()
  const [placement, setPlacement] = useState<MenuPlacement | null>(null)
  const [focused, setFocused] = useState(0)

  const items = [...TURN_INTO_COMMANDS, ...NODE_ACTIONS]

  useLayoutEffect(() => {
    const element = ref.current
    const view = element?.ownerDocument.defaultView
    if (!element || !view) return
    setPlacement(
      placeMenu(
        rect,
        { height: element.scrollHeight, width: element.offsetWidth },
        { height: view.innerHeight, width: view.innerWidth },
      ),
    )
  }, [rect])

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }
    const delta = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    if (!delta) return
    event.preventDefault()
    const next = (focused + delta + items.length) % items.length
    setFocused(next)
    ref.current?.querySelectorAll('button')[next]?.focus()
  }

  const item = (command: RichtextCommand, index: number) => (
    <button
      key={command.id}
      type="button"
      role="menuitem"
      aria-label={command.title}
      tabIndex={index === focused ? 0 : -1}
      onFocus={() => setFocused(index)}
      onMouseEnter={() => setFocused(index)}
      // mousedown, not click: by click time the editor has lost the selection
      // the command needs to act on.
      onMouseDown={(event) => {
        event.preventDefault()
        onRun(command)
      }}
      onClick={() => onRun(command)}
      style={{ ...ITEM, background: index === focused ? '#eef2ec' : 'transparent' }}
    >
      <span style={{ display: 'inline-flex', color: '#767676' }}>{command.icon}</span>
      {command.title}
    </button>
  )

  return (
    <motion.div
      ref={ref}
      role="menu"
      aria-label="Block options"
      onKeyDown={onKeyDown}
      initial={reduceMotion ? false : { opacity: 0, y: -2 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.15, ease: 'easeInOut' }}
      style={{
        ...PANEL,
        left: placement?.left ?? rect.left,
        top: placement?.above ? undefined : (placement?.top ?? rect.bottom + 4),
        bottom: placement?.above ? placement.bottom : undefined,
        maxHeight: placement?.maxHeight,
      }}
    >
      <div style={HEADING}>Turn into</div>
      {TURN_INTO_COMMANDS.map((command, index) => item(command, index))}
      <div style={{ borderTop: '1px solid #e5e5e5', margin: '0.25rem 0' }} />
      {NODE_ACTIONS.map((command, index) => item(command, TURN_INTO_COMMANDS.length + index))}
    </motion.div>
  )
}
