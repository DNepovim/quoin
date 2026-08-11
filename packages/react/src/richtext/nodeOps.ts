import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { TextSelection, type EditorState, type Transaction } from '@tiptap/pm/state'

interface TopLevelRange {
  /** Index of the node among the document's direct children. */
  index: number
  /** Document position immediately before the node. */
  from: number
  /** Document position immediately after the node. */
  to: number
  node: ProseMirrorNode
}

/** The top-level node the selection sits in. */
export function topLevelRange(state: EditorState): TopLevelRange | null {
  const { $from } = state.selection
  if ($from.depth === 0) return null

  const index = $from.index(0)
  const doc = state.doc
  const node = doc.child(index)

  let from = 0
  for (let i = 0; i < index; i++) from += doc.child(i).nodeSize

  return { index, from, to: from + node.nodeSize, node }
}

/**
 * Moves the selection's top-level node one place up or down.
 *
 * Returns `null` at the ends of the document rather than a no-op transaction,
 * so the caller can leave the key unhandled and let it do whatever it normally
 * would.
 */
export function moveTopLevelNode(state: EditorState, direction: -1 | 1): Transaction | null {
  const range = topLevelRange(state)
  if (!range) return null

  const doc = state.doc
  const targetIndex = range.index + direction
  if (targetIndex < 0 || targetIndex >= doc.childCount) return null

  const sibling = doc.child(targetIndex)
  // Where the node lands once it has been lifted out: past the next sibling
  // going down, or at the previous sibling's start going up.
  const insertAt = direction === 1 ? range.from + sibling.nodeSize : range.from - sibling.nodeSize

  // Offset of the caret inside the node, so it travels with the content.
  const caretOffset = state.selection.from - range.from

  const tr = state.tr.delete(range.from, range.to).insert(insertAt, range.node)
  const caret = Math.min(insertAt + caretOffset, tr.doc.content.size)
  return tr.setSelection(TextSelection.near(tr.doc.resolve(caret)))
}

const LIST_TYPES = new Set(['bulletList', 'orderedList'])

/** Inserts a copy of the top-level node directly below it. */
export function duplicateTopLevelNode(state: EditorState): Transaction | null {
  const range = topLevelRange(state)
  if (!range) return null

  // Markdown cannot express two adjacent lists of the same type — they always
  // parse back as one. Appending the items instead of inserting a sibling list
  // makes the editor show now what a reload would show anyway, rather than
  // changing shape behind the author's back.
  if (LIST_TYPES.has(range.node.type.name)) {
    const tr = state.tr.insert(range.to - 1, range.node.content)
    return tr.setSelection(TextSelection.near(tr.doc.resolve(range.to)))
  }

  const tr = state.tr.insert(range.to, range.node.copy(range.node.content))
  return tr.setSelection(TextSelection.near(tr.doc.resolve(range.to + 1)))
}

/** Removes the top-level node. */
export function deleteTopLevelNode(state: EditorState): Transaction | null {
  const range = topLevelRange(state)
  if (!range) return null
  // Removing the only node would leave an empty doc, which the schema forbids.
  if (state.doc.childCount === 1) {
    const empty = state.schema.nodes.paragraph?.create()
    if (!empty) return null
    const tr = state.tr.replaceWith(range.from, range.to, empty)
    return tr.setSelection(TextSelection.near(tr.doc.resolve(range.from + 1)))
  }
  const tr = state.tr.delete(range.from, range.to)
  return tr.setSelection(
    TextSelection.near(tr.doc.resolve(Math.min(range.from, tr.doc.content.size))),
  )
}
