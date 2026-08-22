import { Extension } from '@tiptap/core'
import { PluginKey } from '@tiptap/pm/state'
import Suggestion, { type SuggestionProps } from '@tiptap/suggestion'
import { filterCommands, RICHTEXT_COMMANDS, type RichtextCommand } from './commands'
import { allowedCommands, type RichtextExtensionOpts } from './extensions'

export interface SlashSession {
  items: RichtextCommand[]
  /** Caret rect in the editor document's viewport coordinates. */
  rect: DOMRect | null
  /** Applies a command, deleting the `/query` that triggered it. */
  command: (item: RichtextCommand) => void
}

export interface SlashBridge {
  onStart: (session: SlashSession) => void
  onUpdate: (session: SlashSession) => void
  onExit: () => void
  onKeyDown: (event: KeyboardEvent) => boolean
}

function toSession(props: SuggestionProps<RichtextCommand>): SlashSession {
  return {
    items: props.items,
    rect: props.clientRect?.() ?? null,
    command: (item) => props.command(item),
  }
}

/**
 * Opens the command menu on `/`.
 *
 * The trigger is deliberately narrow: only at the start of a line, and never in
 * a code block. Prose is full of `and/or`, dates and paths, and a menu that
 * opens mid-sentence is a bug rather than a feature.
 */
export function slashSuggestion(bridge: { current: SlashBridge }, opts?: RichtextExtensionOpts) {
  return Extension.create({
    name: 'quoinSlash',

    addProseMirrorPlugins() {
      return [
        Suggestion<RichtextCommand>({
          editor: this.editor,
          char: '/',
          startOfLine: true,
          pluginKey: new PluginKey('quoinSlash'),
          allow: ({ state, range }) => {
            const $from = state.doc.resolve(range.from)
            if ($from.parent.type.name === 'codeBlock') return false
            return $from.parent.type.isTextblock
          },
          // A restricted field offers fewer blocks; an inline one offers none.
          items: ({ query }) => filterCommands(query, allowedCommands(RICHTEXT_COMMANDS, opts)),
          command: ({ editor, range, props }) => props.run(editor, range),
          render: () => ({
            onStart: (props) => bridge.current.onStart(toSession(props)),
            onUpdate: (props) => bridge.current.onUpdate(toSession(props)),
            onKeyDown: ({ event }) => bridge.current.onKeyDown(event),
            onExit: () => bridge.current.onExit(),
          }),
        }),
      ]
    },
  })
}
