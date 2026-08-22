import { EditorState, NodeSelection, TextSelection } from '@tiptap/pm/state'
import { describe, expect, it } from 'vitest'
import { dropSelectionPlugin } from './drop'
import { richtextSchema } from './extensions'
import { markdownToDoc } from './markdown'

const schema = richtextSchema()

function stateWith(markdown = 'first\n\n## second\n\nthird') {
  return EditorState.create({
    doc: markdownToDoc(markdown),
    schema,
    plugins: [dropSelectionPlugin()],
  })
}

/** Position before the `index`-th top-level node. */
function before(state: EditorState, index: number) {
  let pos = 0
  for (let i = 0; i < index; i++) pos += state.doc.child(i).nodeSize
  return pos
}

describe('dropSelectionPlugin', () => {
  it('replaces the node selection a drop leaves behind with a caret', () => {
    // ProseMirror ends a drop with the moved block selected, which reads as an
    // error state and makes the next keystroke replace the block.
    const state = stateWith()
    const next = state.apply(
      state.tr
        .setSelection(NodeSelection.create(state.doc, before(state, 1)))
        .setMeta('uiEvent', 'drop'),
    )
    expect(next.selection).toBeInstanceOf(TextSelection)
    expect(next.selection.empty).toBe(true)
  })

  it('puts the caret inside the block that was dropped', () => {
    const state = stateWith()
    const next = state.apply(
      state.tr
        .setSelection(NodeSelection.create(state.doc, before(state, 1)))
        .setMeta('uiEvent', 'drop'),
    )
    expect(next.doc.resolve(next.selection.from).parent.textContent).toBe('second')
  })

  it('leaves a node selection made any other way alone', () => {
    // Selecting a node is a legitimate state on its own — only the one a drop
    // produces is unwanted.
    const state = stateWith()
    const next = state.apply(
      state.tr.setSelection(NodeSelection.create(state.doc, before(state, 1))),
    )
    expect(next.selection).toBeInstanceOf(NodeSelection)
  })

  it('leaves an ordinary text selection alone', () => {
    const state = stateWith()
    const next = state.apply(
      state.tr.setSelection(TextSelection.near(state.doc.resolve(2))).setMeta('uiEvent', 'drop'),
    )
    expect(next.selection).toBeInstanceOf(TextSelection)
    expect(next.selection.from).toBe(2)
  })
})
