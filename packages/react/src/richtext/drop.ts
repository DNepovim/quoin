import { Extension } from '@tiptap/core'
import { NodeSelection, Plugin, PluginKey, TextSelection } from '@tiptap/pm/state'

/**
 * Leaves a caret in the block that was just dropped.
 *
 * ProseMirror ends a drop with the moved node *selected*, which draws the whole
 * block in the selection colour — it reads as an error state rather than as
 * "here is where it landed", and the next keystroke would replace the block
 * instead of typing into it.
 *
 * Keyed off the `uiEvent` meta ProseMirror puts on the drop transaction, so an
 * ordinary node selection made any other way is left alone.
 */
export function dropSelectionPlugin() {
  return new Plugin({
    key: new PluginKey('quoinDropSelection'),
    appendTransaction(transactions, _oldState, newState) {
      if (!transactions.some((tr) => tr.getMeta('uiEvent') === 'drop')) return null
      const { selection } = newState
      if (!(selection instanceof NodeSelection)) return null
      return newState.tr.setSelection(TextSelection.near(newState.doc.resolve(selection.from)))
    },
  })
}

export function dropSelection() {
  return Extension.create({
    name: 'quoinDropSelection',
    addProseMirrorPlugins() {
      return [dropSelectionPlugin()]
    },
  })
}
