import type { Node as ProseMirrorNode, ResolvedPos } from '@tiptap/pm/model'
import { TextSelection, type EditorState, type Transaction } from '@tiptap/pm/state'

interface HandledRange {
  /** Document position immediately before the node. */
  from: number
  /** Document position immediately after the node. */
  to: number
  node: ProseMirrorNode
  /** Index among its siblings — other list items, or other top-level blocks. */
  index: number
  siblingCount: number
  /** Depth of the node itself; 1 for a top-level block, deeper for a list item. */
  depth: number
}

const LIST_ITEM = 'listItem'
const LIST_TYPES = new Set(['bulletList', 'orderedList'])

/**
 * The depth the handle acts at, given a position resolved at or inside a node.
 *
 * A list item is handled in its own right rather than as part of its list: a
 * list is usually several separate thoughts, and reordering one of them is the
 * common operation. The innermost item wins, so nested lists behave the same.
 * Everything else is handled as a top-level block.
 */
export function handledDepth($pos: ResolvedPos): number {
  for (let depth = $pos.depth; depth >= 1; depth--) {
    if ($pos.node(depth).type.name === LIST_ITEM) return depth
  }
  return 1
}

/** The node the handle acts on for a document position. */
function handledRangeAt(doc: ProseMirrorNode, pos: number): HandledRange | null {
  const clamped = Math.min(Math.max(pos, 0), doc.content.size)
  const $pos = doc.resolve(clamped)
  // Depth 0 means the position already sits between top-level nodes.
  const from = $pos.depth === 0 ? clamped : $pos.before(handledDepth($pos))
  const $before = doc.resolve(from)
  const node = $before.nodeAfter
  if (!node) return null

  return {
    from,
    to: from + node.nodeSize,
    node,
    index: $before.index(),
    siblingCount: $before.parent.childCount,
    depth: $before.depth + 1,
  }
}

/** The node the handle acts on for the current selection. */
export function handledRange(state: EditorState): HandledRange | null {
  return handledRangeAt(state.doc, state.selection.from)
}

/** Puts the caret at the nearest valid text position to `pos`. */
function caretAt(tr: Transaction, pos: number): Transaction {
  const clamped = Math.min(Math.max(pos, 0), tr.doc.content.size)
  return tr.setSelection(TextSelection.near(tr.doc.resolve(clamped)))
}

/**
 * Moves the handled node one place up or down among its siblings.
 *
 * Returns `null` at the ends — the first item of a list will not jump out of it
 * — so the caller can leave the key unhandled rather than swallowing it.
 */
export function moveHandledNode(state: EditorState, direction: -1 | 1): Transaction | null {
  const range = handledRange(state)
  if (!range) return null

  const target = range.index + direction
  if (target < 0 || target >= range.siblingCount) return null

  const $before = state.doc.resolve(range.from)
  const sibling = $before.parent.child(target)
  // Siblings are contiguous, so this arithmetic holds at any depth.
  const insertAt = direction === 1 ? range.from + sibling.nodeSize : range.from - sibling.nodeSize
  const caretOffset = state.selection.from - range.from

  const tr = state.tr.delete(range.from, range.to).insert(insertAt, range.node)
  return caretAt(tr, insertAt + caretOffset)
}

/** Inserts a copy of the handled node directly after it. */
export function duplicateHandledNode(state: EditorState): Transaction | null {
  const range = handledRange(state)
  if (!range) return null

  // Markdown cannot express two adjacent lists of the same type — they always
  // parse back as one. Appending the items instead of inserting a sibling list
  // makes the editor show now what a reload would show anyway. A list *item*
  // has no such problem: a duplicated item is simply another item.
  if (LIST_TYPES.has(range.node.type.name)) {
    return caretAt(state.tr.insert(range.to - 1, range.node.content), range.to)
  }

  const tr = state.tr.insert(range.to, range.node.copy(range.node.content))
  return caretAt(tr, range.to + 1)
}

/** Removes the handled node. */
export function deleteHandledNode(state: EditorState): Transaction | null {
  const range = handledRange(state)
  if (!range) return null

  // Removing the last item would leave an empty list, which the schema forbids,
  // so the list goes with it.
  if (range.siblingCount === 1 && range.depth > 1) {
    const parent = handledRangeAt(state.doc, range.from - 1)
    if (parent) return caretAt(state.tr.delete(parent.from, parent.to), parent.from)
  }

  // Likewise an empty document: leave a paragraph behind.
  if (range.siblingCount === 1) {
    const empty = state.schema.nodes.paragraph?.create()
    if (!empty) return null
    return caretAt(state.tr.replaceWith(range.from, range.to, empty), range.from + 1)
  }

  return caretAt(state.tr.delete(range.from, range.to), range.from)
}
