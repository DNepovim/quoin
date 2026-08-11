import { Extension } from '@tiptap/core'
import { EditorContent, useEditor } from '@tiptap/react'
import { useEffect, useRef, useState } from 'react'
import type { EditorStore, SetValueOpts } from '../store/editor'
import { richtextExtensions } from './extensions'
import { docToMarkdown, markdownToJSON } from './markdown'
import { HANDLE_GAP, HANDLE_SIZE, NodeHandle } from './NodeHandle'
import { NodeMenu } from './NodeMenu'
import { moveTopLevelNode } from './nodeOps'
import { pasteHandling } from './paste'
import { RichTextMenu } from './RichTextMenu'
import { SlashMenu } from './SlashMenu'
import { useNodeHandle, type HoveredNode } from './useNodeHandle'
import { useSlashMenu } from './useSlashMenu'

export interface RichTextEditorProps {
  value: string
  onChange: (markdown: string, opts?: SetValueOpts) => void
  fieldId?: string
  placeholder?: string
  /**
   * The editor keeps no undo stack of its own — the store owns history. Without
   * a store the editor still works, but undo is not wired up.
   */
  store?: EditorStore
}

interface SelectionMeta {
  from: number
  to: number
}

function isSelectionMeta(value: unknown): value is SelectionMeta {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as SelectionMeta).from === 'number' &&
    typeof (value as SelectionMeta).to === 'number'
  )
}

/**
 * Keyboard reordering. With drag deferred (spec §5.2) this is the only way to
 * reorder a node, so it is not an accessibility extra — it is the feature.
 */
function reorderKeymap() {
  return Extension.create({
    name: 'quoinReorder',
    addKeyboardShortcuts() {
      const move = (direction: -1 | 1) => () => {
        const tr = moveTopLevelNode(this.editor.state, direction)
        // No transaction at the ends of the document: leave the key unhandled
        // rather than swallowing it.
        if (!tr) return false
        this.editor.view.dispatch(tr)
        return true
      }
      return { 'Alt-Shift-ArrowUp': move(-1), 'Alt-Shift-ArrowDown': move(1) }
    },
  })
}

/**
 * Sends undo/redo to the store instead of leaving the keys unhandled.
 *
 * Disabling ProseMirror's history does not make `Mod-z` free — it lets it fall
 * through to the browser's native contenteditable undo, which rewrites the DOM
 * behind ProseMirror's back and corrupts the document. Returning `true` is what
 * preempts that.
 */
function historyKeymap(store?: EditorStore) {
  return Extension.create({
    name: 'quoinHistoryKeymap',
    addKeyboardShortcuts() {
      const run = (action: 'undo' | 'redo') => () => {
        if (!store) return false
        store.getState()[action]()
        return true
      }
      return { 'Mod-z': run('undo'), 'Mod-Shift-z': run('redo'), 'Mod-y': run('redo') }
    },
  })
}

export function RichTextEditor({
  value,
  onChange,
  fieldId,
  placeholder,
  store,
}: RichTextEditorProps) {
  // The last Markdown this editor emitted. Incoming values equal to it are the
  // echo of our own edit coming back through the store and must be ignored.
  const lastEmitted = useRef(value)
  // The selection as of the previous transaction — the caret position an undo
  // of the next edit should restore.
  const priorSelection = useRef<SelectionMeta>({ from: 0, to: 0 })
  const slash = useSlashMenu()
  const [menuOpen, setMenuOpen] = useState(false)

  const editor: ReturnType<typeof useEditor> = useEditor({
    // `pasteHandling` is composed here rather than inside `richtextExtensions`:
    // it needs the Markdown parser, which is built from the schema, so folding
    // it into the extension list would make those three modules circular.
    extensions: [
      ...richtextExtensions({ placeholder }),
      pasteHandling(),
      slash.extension,
      reorderKeymap(),
      historyKeymap(store),
    ],
    content: markdownToJSON(value),
    onUpdate: ({ editor }) => {
      const markdown = docToMarkdown(editor.state.doc)
      const after = { from: editor.state.selection.from, to: editor.state.selection.to }
      lastEmitted.current = markdown
      onChange(markdown, {
        // Groups a typing run into a single undo entry. The store keeps the
        // first `before` of a merged run, so undo lands where the run started.
        coalesce: fieldId,
        meta: { before: priorSelection.current, after },
      })
      priorSelection.current = after
    },
  })

  const node = useNodeHandle(editor)

  useEffect(() => {
    if (!editor) return
    if (value === lastEmitted.current) return

    // Deliberately not gated on `!editor.isFocused`: under store-owned history
    // an undo arrives while the user is still typing in this field, and that
    // guard would swallow exactly the update it exists to deliver.
    lastEmitted.current = value
    // `false` — emitting an update here would push the undo result back onto
    // the stack as a fresh edit.
    editor.commands.setContent(markdownToJSON(value), false)

    const meta = store?.getState().lastAppliedMeta
    if (isSelectionMeta(meta)) {
      // Best-effort: the store holds whole values rather than ProseMirror steps,
      // so an offset can outlive the text it pointed at. Clamp rather than throw.
      const size = editor.state.doc.content.size
      const clamp = (n: number) => Math.min(Math.max(n, 0), size)
      editor.commands.setTextSelection({ from: clamp(meta.from), to: clamp(meta.to) })
    }
  }, [editor, value, store])

  const closeMenu = () => {
    setMenuOpen(false)
    node.hold(false)
    node.clear()
  }

  return (
    <>
      {editor ? <RichTextMenu editor={editor} /> : null}
      <EditorContent editor={editor} data-quoin-field={fieldId} />
      {slash.session ? (
        <SlashMenu
          items={slash.session.items}
          index={slash.index}
          rect={slash.session.rect}
          onSelect={slash.select}
          onHover={slash.hover}
        />
      ) : null}
      {editor && node.hovered ? (
        <NodeHandle
          editor={editor}
          hovered={node.hovered}
          open={menuOpen}
          onKeepAlive={node.keepAlive}
          onToggle={() => {
            // Clicking the handle selects the node, so the menu's commands and
            // any typing that follows act on it.
            if (!menuOpen) editor.commands.setTextSelection(node.hovered!.pos)
            node.hold(!menuOpen)
            setMenuOpen(!menuOpen)
          }}
        />
      ) : null}
      {editor && menuOpen && node.hovered ? (
        <NodeMenu
          rect={handleRect(node.hovered)}
          onRun={(command) => {
            command.run(editor)
            closeMenu()
          }}
          onClose={closeMenu}
        />
      ) : null}
    </>
  )
}

/**
 * Where the menu hangs from: the handle, not the node.
 *
 * `placeMenu` slides it back inside the viewport from here, which matters most
 * in the canvas — the gutter is close to the frame's edge, so a menu left at
 * this x would hang outside and be clipped.
 */
function handleRect(hovered: HoveredNode): DOMRect {
  const left = hovered.editorRect.left - HANDLE_GAP - HANDLE_SIZE
  return {
    ...hovered.rect,
    left,
    top: hovered.rect.top,
    bottom: hovered.rect.top + HANDLE_SIZE,
  } as DOMRect
}
