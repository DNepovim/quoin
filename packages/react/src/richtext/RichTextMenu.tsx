import type { Editor } from '@tiptap/core'
import { BubbleMenu } from '@tiptap/react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { BubbleToolbar } from './BubbleToolbar'
import type { RichtextExtensionOpts } from './extensions'
import { LinkEditor } from './LinkEditor'

interface RichTextMenuProps {
  editor: Editor
  opts?: RichtextExtensionOpts
}

/**
 * The selection bubble: formatting controls, swapping to a URL field when the
 * link control is used.
 *
 * One bubble rather than two, so there is a single piece of positioning logic
 * to keep iframe-safe.
 */
export function RichTextMenu({ editor, opts }: RichTextMenuProps) {
  const [editingLink, setEditingLink] = useState(false)
  const reduceMotion = useReducedMotion()

  return (
    <BubbleMenu
      editor={editor}
      shouldShow={({ state }) =>
        // Non-empty selection, or a caret sitting inside a link — the latter is
        // what makes an existing link editable without selecting it first.
        !state.selection.empty || editor.isActive('link')
      }
      tippyOptions={{
        duration: reduceMotion ? 0 : 150,
        // Never portal to the ambient document.body. Inside the canvas the
        // anchor is measured in the iframe's coordinate space, so the bubble
        // would land in the wrong place or off-screen entirely (spec §8).
        appendTo: () => editor.view.dom.ownerDocument.body,
        onHidden: () => setEditingLink(false),
      }}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={editingLink ? 'link' : 'toolbar'}
          initial={reduceMotion ? false : { opacity: 0, y: 2 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: 2 }}
          transition={{ duration: 0.15, ease: 'easeInOut' }}
          style={{
            position: 'relative',
            display: 'flex',
            border: '1px solid #cccccc',
            background: '#ffffff',
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.12)',
          }}
        >
          {editingLink ? (
            <LinkEditor editor={editor} onClose={() => setEditingLink(false)} />
          ) : (
            <BubbleToolbar editor={editor} opts={opts} onLink={() => setEditingLink(true)} />
          )}
        </motion.div>
      </AnimatePresence>
    </BubbleMenu>
  )
}
