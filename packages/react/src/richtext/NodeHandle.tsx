import { DotsSixVertical } from '@phosphor-icons/react'
import type { Editor } from '@tiptap/core'
import { NodeSelection } from '@tiptap/pm/state'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { HoveredNode } from './useNodeHandle'

interface NodeHandleProps {
  editor: Editor
  hovered: HoveredNode
  open: boolean
  onToggle: () => void
  /** Cancels the pending hide, so pointing at the handle keeps it alive. */
  onKeepAlive: () => void
}

export const HANDLE_SIZE = 20
export const HANDLE_GAP = 6

/**
 * The per-node handle: click for the block menu, drag to reorder.
 *
 * It sits in the gutter to the **left** of the node, aligned to the editor's
 * left edge rather than the text's, so it forms a straight column.
 */
export function NodeHandle({ editor, hovered, open, onToggle, onKeepAlive }: NodeHandleProps) {
  const reduceMotion = useReducedMotion()

  /**
   * Hands the node to ProseMirror's own drag machinery.
   *
   * Setting `view.dragging` is what makes the drop move the node rather than
   * re-parse the clipboard — the drag starts outside the editor's DOM, so
   * ProseMirror's own dragstart handler never runs and cannot set it for us.
   */
  const onDragStart = (event: React.DragEvent) => {
    const { view } = editor
    const selection = NodeSelection.create(view.state.doc, hovered.nodePos)
    view.dispatch(view.state.tr.setSelection(selection))

    const slice = view.state.selection.content()
    view.dragging = { slice, move: true }

    event.dataTransfer.effectAllowed = 'move'
    // Firefox aborts a drag that carries no data at all.
    event.dataTransfer.setData(
      'text/plain',
      view.state.doc.textBetween(selection.from, selection.to, ' '),
    )

    const dom = view.nodeDOM(hovered.nodePos)
    if (dom instanceof HTMLElement) event.dataTransfer.setDragImage(dom, 0, 0)
  }

  return (
    <AnimatePresence>
      {/* The animation lives on a wrapper because `motion.button` replaces the
          native drag props with its own gesture handlers. */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={reduceMotion ? undefined : { opacity: 0 }}
        transition={{ duration: 0.15, ease: 'easeInOut' }}
        onMouseEnter={onKeepAlive}
        onMouseMove={onKeepAlive}
        style={{
          position: 'fixed',
          zIndex: 40,
          left: hovered.editorRect.left - HANDLE_GAP - HANDLE_SIZE,
          top: hovered.rect.top,
          width: HANDLE_SIZE,
          height: HANDLE_SIZE,
        }}
      >
        <button
          type="button"
          aria-label="Block options"
          aria-haspopup="menu"
          aria-expanded={open}
          // Deliberately no mousedown preventDefault: it would stop the drag
          // from ever starting.
          draggable
          onDragStart={onDragStart}
          onDragEnd={() => {
            editor.view.dragging = null
          }}
          onClick={onToggle}
          style={{
            width: '100%',
            height: '100%',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 0,
            border: '1px solid #cccccc',
            background: open ? '#eef2ec' : '#ffffff',
            color: '#767676',
            cursor: 'grab',
          }}
        >
          <DotsSixVertical size={14} />
        </button>
      </motion.div>
    </AnimatePresence>
  )
}
