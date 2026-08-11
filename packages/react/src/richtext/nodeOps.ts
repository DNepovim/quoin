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

/** Describes the node starting at `from`, which must be a position before one. */
function rangeStartingAt(doc: ProseMirrorNode, from: number): HandledRange | null {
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

/** The node the handle acts on for a document position. */
function handledRangeAt(doc: ProseMirrorNode, pos: number): HandledRange | null {
  const clamped = Math.min(Math.max(pos, 0), doc.content.size)
  const $pos = doc.resolve(clamped)
  // Depth 0 means the position already sits between top-level nodes.
  const from = $pos.depth === 0 ? clamped : $pos.before(handledDepth($pos))
  return rangeStartingAt(doc, from)
}

/** The node containing `range` — the list, for a list item. */
function parentRange(doc: ProseMirrorNode, range: HandledRange): HandledRange | null {
  // Not `range.from - 1`: for any item but the first that lands *inside the
  // previous sibling*, which then resolves back to a sibling rather than the
  // parent.
  const $from = doc.resolve(range.from)
  if ($from.depth === 0) return null
  return rangeStartingAt(doc, $from.before($from.depth))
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

/** Swaps a node with the sibling `direction` away from it. */
function swapWithSibling(
  state: EditorState,
  range: HandledRange,
  direction: -1 | 1,
): Transaction | null {
  const target = range.index + direction
  if (target < 0 || target >= range.siblingCount) return null

  const sibling = state.doc.resolve(range.from).parent.child(target)
  // Siblings are contiguous, so this arithmetic holds at any depth.
  const insertAt = direction === 1 ? range.from + sibling.nodeSize : range.from - sibling.nodeSize
  const caretOffset = state.selection.from - range.from

  const tr = state.tr.delete(range.from, range.to).insert(insertAt, range.node)
  return caretAt(tr, insertAt + caretOffset)
}

/**
 * Carries a list item out of its list, wrapped in a list of its own.
 *
 * It lands on the far side of the list's neighbour rather than immediately
 * beside the list, and that is not cosmetic: Markdown cannot keep two adjacent
 * lists of the same type apart, so a new list placed directly against the old
 * one would merge straight back into it on the next load and the move would
 * appear to undo itself. With no neighbour to clear there is nowhere safe to
 * land, so the move is refused.
 */
function moveOutOfList(
  state: EditorState,
  item: HandledRange,
  direction: -1 | 1,
): Transaction | null {
  const list = parentRange(state.doc, item)
  if (!list || !LIST_TYPES.has(list.node.type.name)) return null

  // A one-item list has nothing to leave behind, so it travels as a whole.
  if (item.siblingCount === 1) return swapWithSibling(state, list, direction)

  const neighbourIndex = list.index + direction
  if (neighbourIndex < 0 || neighbourIndex >= list.siblingCount) return null
  const neighbour = state.doc.resolve(list.from).parent.child(neighbourIndex)

  const wrapped = list.node.type.create(list.node.attrs, item.node)
  // Going down, the list has already shrunk by the item that was lifted out.
  const insertAt =
    direction === -1
      ? list.from - neighbour.nodeSize
      : list.to - item.node.nodeSize + neighbour.nodeSize

  const tr = state.tr.delete(item.from, item.to).insert(insertAt, wrapped)
  return caretAt(tr, insertAt + 2)
}

/**
 * Moves the handled node one place up or down.
 *
 * Within its siblings normally; a list item at either end of its list leaves the
 * list, carried in a list of its own. Returns `null` when there is nowhere to
 * go, so the caller can leave the key unhandled rather than swallowing it.
 */
export function moveHandledNode(state: EditorState, direction: -1 | 1): Transaction | null {
  const range = handledRange(state)
  if (!range) return null

  const swapped = swapWithSibling(state, range, direction)
  if (swapped) return swapped

  // At a boundary. Only a list item has anywhere further to go.
  if (range.depth <= 1) return null
  return moveOutOfList(state, range, direction)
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
    const parent = parentRange(state.doc, range)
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
