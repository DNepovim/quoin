import { EditorState, TextSelection } from '@tiptap/pm/state'
import { describe, expect, it } from 'vitest'
import { richtextSchema } from './extensions'
import { docToMarkdown, markdownToDoc } from './markdown'
import { deleteHandledNode, duplicateHandledNode, handledRange, moveHandledNode } from './nodeOps'

const schema = richtextSchema()

/** A state whose caret sits at `pos` in the parsed document. */
function stateAtPos(markdown: string, pos: number): EditorState {
  const doc = markdownToDoc(markdown)
  const state = EditorState.create({ doc, schema })
  return state.apply(state.tr.setSelection(TextSelection.near(state.doc.resolve(pos))))
}

/** A state whose caret sits inside the `index`-th top-level node. */
function stateAt(markdown: string, index: number): EditorState {
  const doc = markdownToDoc(markdown)
  let pos = 0
  for (let i = 0; i < index; i++) pos += doc.child(i).nodeSize
  return stateAtPos(markdown, pos + 1)
}

/** A state whose caret sits inside list item `item` of the `index`-th block. */
function stateInItem(markdown: string, index: number, item: number): EditorState {
  const doc = markdownToDoc(markdown)
  let pos = 0
  for (let i = 0; i < index; i++) pos += doc.child(i).nodeSize
  const list = doc.child(index)
  let inner = pos + 1
  for (let i = 0; i < item; i++) inner += list.child(i).nodeSize
  return stateAtPos(markdown, inner + 2)
}

const DOC = 'first\n\n## second\n\nthird'
const LIST = 'intro\n\n- alpha\n- beta\n- gamma'

describe('handledRange', () => {
  it('handles a paragraph as a top-level block', () => {
    const range = handledRange(stateAt(DOC, 1))
    expect(range?.node.type.name).toBe('heading')
    expect(range?.depth).toBe(1)
  })

  it('handles a list item in its own right, not the whole list', () => {
    const range = handledRange(stateInItem(LIST, 1, 1))
    expect(range?.node.type.name).toBe('listItem')
    expect(range?.node.textContent).toBe('beta')
    expect(range?.index).toBe(1)
    expect(range?.siblingCount).toBe(3)
  })

  it('counts a list item against its siblings, not the document', () => {
    const range = handledRange(stateInItem(LIST, 1, 0))
    expect(range?.index).toBe(0)
    expect(range?.siblingCount).toBe(3)
  })
})

describe('moveHandledNode', () => {
  const moved = (state: EditorState, dir: -1 | 1) => {
    const tr = moveHandledNode(state, dir)
    return tr ? docToMarkdown(tr.doc) : null
  }

  it('moves a top-level block down', () => {
    expect(moved(stateAt(DOC, 0), 1)).toBe('## second\n\nfirst\n\nthird')
  })

  it('moves a top-level block up', () => {
    expect(moved(stateAt(DOC, 2), -1)).toBe('first\n\nthird\n\n## second')
  })

  it('refuses to move the first block up', () => {
    expect(moveHandledNode(stateAt(DOC, 0), -1)).toBeNull()
  })

  it('refuses to move the last block down', () => {
    expect(moveHandledNode(stateAt(DOC, 2), 1)).toBeNull()
  })

  it('moves a list item within its list', () => {
    expect(moved(stateInItem(LIST, 1, 1), -1)).toBe('intro\n\n- beta\n- alpha\n- gamma')
    expect(moved(stateInItem(LIST, 1, 1), 1)).toBe('intro\n\n- alpha\n- gamma\n- beta')
  })

  it('carries the first item out of the list, past what precedes it', () => {
    // Not merely out of the list: Markdown cannot keep two adjacent lists of the
    // same type apart, so landing next to the old list would merge back into it.
    expect(moved(stateInItem(LIST, 1, 0), -1)).toBe('- alpha\n\nintro\n\n- beta\n- gamma')
  })

  it('carries the last item out of the list, past what follows it', () => {
    const doc = '- alpha\n- beta\n- gamma\n\noutro'
    expect(moved(stateInItem(doc, 0, 2), 1)).toBe('- alpha\n- beta\n\noutro\n\n- gamma')
  })

  it('survives the round trip after leaving the list', () => {
    // The whole point of clearing the neighbour: reparsing must not put the
    // item back where it came from.
    const out = moved(stateInItem(LIST, 1, 0), -1)!
    expect(docToMarkdown(markdownToDoc(out))).toBe(out)
  })

  it('refuses to leave when there is no neighbour to clear', () => {
    // Landing against the list it just left would merge straight back.
    expect(moveHandledNode(stateInItem('- alpha\n- beta', 0, 0), -1)).toBeNull()
    expect(moveHandledNode(stateInItem('- alpha\n- beta', 0, 1), 1)).toBeNull()
  })

  it('moves a one-item list as a whole rather than emptying it', () => {
    expect(moved(stateInItem('intro\n\n- only', 1, 0), -1)).toBe('- only\n\nintro')
  })

  it('keeps the caret inside the item it moved', () => {
    const tr = moveHandledNode(stateInItem(LIST, 1, 1), 1)!
    expect(tr.doc.resolve(tr.selection.from).parent.textContent).toBe('beta')
  })
})

describe('duplicateHandledNode', () => {
  it('inserts a copy of a block directly below', () => {
    const tr = duplicateHandledNode(stateAt(DOC, 1))!
    expect(docToMarkdown(tr.doc)).toBe('first\n\n## second\n\n## second\n\nthird')
  })

  it('duplicates a single list item, not the list', () => {
    const tr = duplicateHandledNode(stateInItem(LIST, 1, 1))!
    expect(docToMarkdown(tr.doc)).toBe('intro\n\n- alpha\n- beta\n- beta\n- gamma')
  })
})

describe('deleteHandledNode', () => {
  it('removes a top-level block', () => {
    const tr = deleteHandledNode(stateAt(DOC, 1))!
    expect(docToMarkdown(tr.doc)).toBe('first\n\nthird')
  })

  it('removes a single list item', () => {
    const tr = deleteHandledNode(stateInItem(LIST, 1, 1))!
    expect(docToMarkdown(tr.doc)).toBe('intro\n\n- alpha\n- gamma')
  })

  it('takes the list with the last remaining item', () => {
    // A list with no items is invalid under the schema.
    const tr = deleteHandledNode(stateInItem('intro\n\n- only', 1, 0))!
    expect(docToMarkdown(tr.doc)).toBe('intro')
  })

  it('leaves an empty paragraph when deleting the only block', () => {
    const tr = deleteHandledNode(stateAt('only', 0))!
    expect(tr.doc.childCount).toBe(1)
    expect(tr.doc.child(0).type.name).toBe('paragraph')
    expect(docToMarkdown(tr.doc)).toBe('')
  })

  it('puts the caret somewhere valid afterwards', () => {
    const tr = deleteHandledNode(stateAt(DOC, 2))!
    expect(tr.selection.from).toBeLessThanOrEqual(tr.doc.content.size)
  })
})
