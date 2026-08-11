import type { Editor } from '@tiptap/core'
import { useEffect, useRef, useState } from 'react'
import { handledDepth } from './nodeOps'

export interface HoveredNode {
  /** Document position immediately before the node — what NodeSelection wants. */
  nodePos: number
  /** Document position inside the node — what a text selection wants. */
  pos: number
  /** The node's rect, in the editor document's viewport coordinates. */
  rect: DOMRect
  /** The editor's own rect, which defines the gutter the handle sits in. */
  editorRect: DOMRect
}

/**
 * How long the handle survives the pointer leaving the editor.
 *
 * The handle sits in the gutter *outside* the editor element, so reaching for it
 * necessarily leaves the editor. Without this grace period the handle would
 * unmount the moment the pointer set off towards it, and could never be clicked.
 */
const LEAVE_GRACE_MS = 200

/**
 * Tracks the top-level node under the pointer, so a handle can be shown beside it.
 *
 * Everything is measured in the editor's own document — inside the canvas that
 * is the iframe — so the handle lands correctly in both mounts (spec §8).
 */
export function useNodeHandle(editor: Editor | null): {
  hovered: HoveredNode | null
  clear: () => void
  hold: (held: boolean) => void
  keepAlive: () => void
} {
  const [hovered, setHovered] = useState<HoveredNode | null>(null)
  // While the menu is open the handle must stay put even though the pointer has
  // long since left the node it belongs to.
  const [held, setHeld] = useState(false)
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const cancelLeave = () => {
    if (leaveTimer.current) clearTimeout(leaveTimer.current)
    leaveTimer.current = null
  }

  useEffect(() => {
    if (!editor) return
    const dom = editor.view.dom as HTMLElement

    const onMove = (event: MouseEvent) => {
      if (held) return
      cancelLeave()

      const at = editor.view.posAtCoords({ left: event.clientX, top: event.clientY })
      if (!at) return setHovered(null)

      // `inside` is the position *before* the innermost node under the pointer,
      // so resolving it lands in that node's parent — depth 0 when the node is
      // already top-level. Falling back to `pos` gives a text position, whose
      // parent is the textblock.
      const start = at.inside >= 0 ? at.inside : at.pos
      const $pos = editor.state.doc.resolve(start)

      // Walk out to the node the handle acts on: a list item in its own right,
      // otherwise the top-level block.
      const topPos = $pos.depth === 0 ? start : $pos.before(handledDepth($pos))
      const node = editor.view.nodeDOM(topPos)
      const element = node instanceof HTMLElement ? node : null
      if (!element) return setHovered(null)

      setHovered({
        nodePos: topPos,
        pos: topPos + 1,
        rect: element.getBoundingClientRect(),
        editorRect: dom.getBoundingClientRect(),
      })
    }

    const onLeave = () => {
      if (held) return
      cancelLeave()
      leaveTimer.current = setTimeout(() => setHovered(null), LEAVE_GRACE_MS)
    }

    dom.addEventListener('mousemove', onMove)
    dom.addEventListener('mouseleave', onLeave)
    return () => {
      cancelLeave()
      dom.removeEventListener('mousemove', onMove)
      dom.removeEventListener('mouseleave', onLeave)
    }
  }, [editor, held])

  return {
    hovered,
    clear: () => {
      cancelLeave()
      setHeld(false)
      setHovered(null)
    },
    hold: setHeld,
    /** Called by the handle itself, so pointing at it cancels the pending hide. */
    keepAlive: cancelLeave,
  }
}
