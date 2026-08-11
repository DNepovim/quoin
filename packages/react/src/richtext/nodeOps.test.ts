import { EditorState, TextSelection } from '@tiptap/pm/state'
import { describe, expect, it } from 'vitest'
import { richtextSchema } from './extensions'
import { docToMarkdown, markdownToDoc } from './markdown'
import {
  deleteTopLevelNode,
  duplicateTopLevelNode,
  moveTopLevelNode,
  topLevelRange,
} from './nodeOps'

const schema = richtextSchema()

/** A state with the caret inside the `index`-th top-level node. */
function stateAt(markdown: string, index: number): EditorState {
  const doc = markdownToDoc(markdown)
  let pos = 0
  for (let i = 0; i < index; i++) pos += doc.child(i).nodeSize
  const state = EditorState.create({ doc, schema })
  return state.apply(state.tr.setSelection(TextSelection.near(state.doc.resolve(pos + 1))))
}

const DOC = 'first\n\n## second\n\nthird'

describe('topLevelRange', () => {
  it('finds the node the caret sits in', () => {
    const range = topLevelRange(stateAt(DOC, 1))
    expect(range?.index).toBe(1)
    expect(range?.node.type.name).toBe('heading')
  })

  it('spans exactly the node', () => {
    const state = stateAt(DOC, 1)
    const range = topLevelRange(state)!
    expect(state.doc.slice(range.from, range.to).content.firstChild?.type.name).toBe('heading')
  })
})

describe('moveTopLevelNode', () => {
  const moved = (markdown: string, index: number, dir: -1 | 1) => {
    const tr = moveTopLevelNode(stateAt(markdown, index), dir)
    return tr ? docToMarkdown(tr.doc) : null
  }

  it('moves a node down', () => {
    expect(moved(DOC, 0, 1)).toBe('## second\n\nfirst\n\nthird')
  })

  it('moves a node up', () => {
    expect(moved(DOC, 2, -1)).toBe('first\n\nthird\n\n## second')
  })

  it('refuses to move the first node up', () => {
    // null rather than a no-op, so the caller can leave the key unhandled.
    expect(moveTopLevelNode(stateAt(DOC, 0), -1)).toBeNull()
  })

  it('refuses to move the last node down', () => {
    expect(moveTopLevelNode(stateAt(DOC, 2), 1)).toBeNull()
  })

  it('moves a whole list rather than one item', () => {
    // The handle acts on top-level nodes, and a list is one of them.
    expect(moved('intro\n\n- a\n- b', 1, -1)).toBe('- a\n- b\n\nintro')
  })

  it('keeps the caret inside the node it moved', () => {
    const state = stateAt(DOC, 0)
    const tr = moveTopLevelNode(state, 1)!
    const $pos = tr.doc.resolve(tr.selection.from)
    expect($pos.parent.textContent).toBe('first')
  })

  it('survives a round trip through Markdown', () => {
    const once = moveTopLevelNode(stateAt(DOC, 0), 1)!
    const back = moveTopLevelNode(
      EditorState.create({ doc: once.doc, schema }).apply(
        EditorState.create({ doc: once.doc, schema }).tr.setSelection(
          TextSelection.near(once.doc.resolve(once.doc.child(0).nodeSize + 1)),
        ),
      ),
      -1,
    )!
    expect(docToMarkdown(back.doc)).toBe(DOC)
  })
})

describe('duplicateTopLevelNode', () => {
  it('inserts a copy directly below', () => {
    const tr = duplicateTopLevelNode(stateAt(DOC, 1))!
    expect(docToMarkdown(tr.doc)).toBe('first\n\n## second\n\n## second\n\nthird')
  })

  it('appends items when duplicating a list', () => {
    // Markdown has no way to keep two adjacent lists of the same type apart, so
    // inserting a sibling list would silently become one list on the next load.
    const tr = duplicateTopLevelNode(stateAt('- a\n- b', 0))!
    expect(tr.doc.childCount).toBe(1)
    expect(docToMarkdown(tr.doc)).toBe('- a\n- b\n- a\n- b')
  })
})

describe('deleteTopLevelNode', () => {
  it('removes the node', () => {
    const tr = deleteTopLevelNode(stateAt(DOC, 1))!
    expect(docToMarkdown(tr.doc)).toBe('first\n\nthird')
  })

  it('leaves an empty paragraph when deleting the only node', () => {
    // An empty document is invalid under the schema.
    const tr = deleteTopLevelNode(stateAt('only', 0))!
    expect(tr.doc.childCount).toBe(1)
    expect(tr.doc.child(0).type.name).toBe('paragraph')
    expect(docToMarkdown(tr.doc)).toBe('')
  })

  it('puts the caret somewhere valid afterwards', () => {
    const tr = deleteTopLevelNode(stateAt(DOC, 2))!
    expect(tr.selection.from).toBeLessThanOrEqual(tr.doc.content.size)
  })
})
