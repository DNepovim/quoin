import * as Popover from '@radix-ui/react-popover'
import { useRef, useState } from 'react'
import { NODE_ACTIONS, TURN_INTO_COMMANDS, type RichtextCommand } from './commands'
import { allowedCommands, type RichtextExtensionOpts } from './extensions'

interface NodeMenuProps {
  onRun: (command: RichtextCommand) => void
  opts?: RichtextExtensionOpts
}

const PANEL: React.CSSProperties = {
  zIndex: 50,
  minWidth: '12rem',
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

/** The established destructive colour, matching the canvas remove control. */
const DANGER = '#b42318'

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
 * Built from the same registry the slash menu uses, so the two cannot drift.
 *
 * A Radix popover rather than hand-rolled positioning, because dismissing on an
 * outside click, closing on Escape and returning focus to the handle are all
 * things it already does correctly. Deliberately **not portalled**: the default
 * container is the outer document, but this tree lives in the canvas iframe,
 * whose coordinate space the anchor is measured in. Left in place, Radix flips
 * and shifts against the frame's own viewport.
 */
export function NodeMenu({ onRun, opts }: NodeMenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [focused, setFocused] = useState(0)

  // A restricted field offers fewer conversions; the actions always apply.
  const conversions = allowedCommands(TURN_INTO_COMMANDS, opts)
  const items = [...conversions, ...NODE_ACTIONS]

  const onKeyDown = (event: React.KeyboardEvent) => {
    const delta = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    if (!delta) return
    event.preventDefault()
    const next = (focused + delta + items.length) % items.length
    setFocused(next)
    ref.current?.querySelectorAll('button')[next]?.focus()
  }

  const item = (command: RichtextCommand, index: number) => {
    const danger = command.tone === 'danger'
    return (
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
        style={{
          ...ITEM,
          color: danger ? DANGER : 'inherit',
          background: index === focused ? (danger ? '#fdf1f0' : '#eef2ec') : 'transparent',
        }}
      >
        {/* The icon inherits the colour so a destructive item reads as one at a
          glance, rather than only on reading the label. */}
        <span style={{ display: 'inline-flex', color: danger ? DANGER : '#767676' }}>
          {command.icon}
        </span>
        {command.title}
      </button>
    )
  }

  return (
    <Popover.Content
      ref={ref}
      role="menu"
      aria-label="Block options"
      // Opens beside the handle rather than below it: with a horizontal side
      // the cross axis is vertical, so Radix *shifts* the menu up or down to
      // keep it in view instead of flipping onto a side that cannot hold it.
      // That is what lets it size to its content without being clipped.
      side="right"
      align="start"
      sideOffset={4}
      collisionPadding={8}
      onKeyDown={onKeyDown}
      style={PANEL}
    >
      {conversions.length > 0 ? (
        <>
          <div style={HEADING}>Turn into</div>
          {conversions.map((command, index) => item(command, index))}
          <div style={{ borderTop: '1px solid #e5e5e5', margin: '0.25rem 0' }} />
        </>
      ) : null}
      {NODE_ACTIONS.map((command, index) => item(command, conversions.length + index))}
    </Popover.Content>
  )
}
