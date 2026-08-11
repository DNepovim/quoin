import { DotsSixVertical } from '@phosphor-icons/react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { HoveredNode } from './useNodeHandle'

interface NodeHandleProps {
  hovered: HoveredNode
  open: boolean
  onToggle: () => void
  /** Cancels the pending hide, so pointing at the handle keeps it alive. */
  onKeepAlive: () => void
}

const SIZE = 20
const GAP = 6

/**
 * The per-node handle.
 *
 * It sits in the gutter to the **right** of the node, aligned to the editor's
 * right edge rather than the text's, so it forms a straight column. Right
 * rather than left because on the canvas a block already owns the left gutter
 * for its own controls — two stacked drag affordances reordering different
 * things would be ambiguous.
 *
 * Drag-to-reorder is deliberately not wired up yet (spec §5.2); `Alt+Shift+↑/↓`
 * is the reordering path for now.
 */
export function NodeHandle({ hovered, open, onToggle, onKeepAlive }: NodeHandleProps) {
  const reduceMotion = useReducedMotion()

  return (
    <AnimatePresence>
      <motion.button
        type="button"
        aria-label="Block options"
        aria-haspopup="menu"
        aria-expanded={open}
        onMouseEnter={onKeepAlive}
        onMouseMove={onKeepAlive}
        onMouseDown={(event) => event.preventDefault()}
        onClick={onToggle}
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={reduceMotion ? undefined : { opacity: 0 }}
        transition={{ duration: 0.15, ease: 'easeInOut' }}
        style={{
          position: 'fixed',
          zIndex: 40,
          left: hovered.editorRect.right + GAP,
          top: hovered.rect.top,
          width: SIZE,
          height: SIZE,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 0,
          border: '1px solid #cccccc',
          background: open ? '#eef2ec' : '#ffffff',
          color: '#767676',
          cursor: 'pointer',
        }}
      >
        <DotsSixVertical size={14} />
      </motion.button>
    </AnimatePresence>
  )
}
