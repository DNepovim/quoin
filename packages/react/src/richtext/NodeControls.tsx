import { DotsSixVertical } from '@phosphor-icons/react'
import * as Popover from '@radix-ui/react-popover'
import type { Editor } from '@tiptap/core'
import { NodeSelection } from '@tiptap/pm/state'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect } from 'react'
import type { RichtextCommand } from './commands'
import type { RichtextExtensionOpts } from './extensions'
import { NodeMenu } from './NodeMenu'
import type { HoveredNode } from './useNodeHandle'

interface NodeControlsProps {
  editor: Editor
  hovered: HoveredNode
  open: boolean
  onOpenChange: (open: boolean) => void
  onRun: (command: RichtextCommand) => void
  /** Cancels the pending hide, so pointing at the handle keeps it alive. */
  onKeepAlive: () => void
  opts?: RichtextExtensionOpts
}

const HANDLE_SIZE = 20
const HANDLE_GAP = 6

/**
 * The per-node handle and its menu: click for block options, drag to reorder.
 *
 * The handle sits in a gutter to the **left** of the text, formed by the
 * editor's own left padding. Inside the editor rather than beside it, so that
 * dragging straight down the gutter still reaches the editor and ProseMirror can
 * show a drop cursor — outside, no event ever fires on it.
 */
export function NodeControls({
  editor,
  hovered,
  open,
  onOpenChange,
  onRun,
  onKeepAlive,
  opts,
}: NodeControlsProps) {
  const reduceMotion = useReducedMotion()

  // Radix dismisses on a click outside, but binds that listener to the document
  // its content lives in — the canvas iframe. A click in the surrounding admin
  // never reaches it, leaving the menu stranded open over the canvas.
  useEffect(() => {
    if (!open) return
    const editorDocument = editor.view.dom.ownerDocument
    if (editorDocument === document) return
    const dismiss = () => onOpenChange(false)
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open, editor, onOpenChange])

  /**
   * Hands the node to ProseMirror's own drag machinery.
   *
   * Setting `view.dragging` is what makes the drop move the node rather than
   * re-parse the clipboard — the drag starts outside the editor's DOM, so
   * ProseMirror's own dragstart handler never runs and cannot set it.
   */
  const onDragStart = (event: React.DragEvent) => {
    const { view } = editor
    const selection = NodeSelection.create(view.state.doc, hovered.nodePos)
    view.dispatch(view.state.tr.setSelection(selection))

    view.dragging = { slice: view.state.selection.content(), move: true }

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
    <Popover.Root open={open} onOpenChange={onOpenChange}>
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
            // Inside the editor's box, not beside it: a handle outside means
            // dragging along the gutter never reaches the editor, so no drop
            // cursor ever appears.
            left: hovered.editorRect.left + HANDLE_GAP / 2,
            top: hovered.rect.top,
            width: HANDLE_SIZE,
            height: HANDLE_SIZE,
          }}
        >
          <Popover.Trigger
            aria-label="Block options"
            // Deliberately no mousedown preventDefault: it would stop the drag
            // from ever starting.
            draggable
            onDragStart={onDragStart}
            onDragEnd={() => {
              editor.view.dragging = null
            }}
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
          </Popover.Trigger>
        </motion.div>
      </AnimatePresence>
      <NodeMenu onRun={onRun} opts={opts} />
    </Popover.Root>
  )
}
