import {
  Code,
  CopySimple,
  ImageSquare,
  ListBullets,
  ListNumbers,
  Minus,
  Paragraph,
  Quotes,
  TextHThree,
  TextHTwo,
  Trash,
} from '@phosphor-icons/react'
import type { Editor, Range } from '@tiptap/core'
import type { ReactNode } from 'react'
import { deleteHandledNode, duplicateHandledNode } from './nodeOps'

export type CommandGroup = 'turnInto' | 'insert' | 'action'

export interface RichtextCommand {
  id: string
  title: string
  /**
   * `turnInto` converts the current node, `insert` adds a new one, `action`
   * operates on the node as a whole. The node menu shows the first and last;
   * the slash menu shows the first two.
   */
  group: CommandGroup
  /** Extra terms that should find this command, e.g. `h2` for Heading 2. */
  aliases: string[]
  icon: ReactNode
  /** Destructive commands are shown in the danger colour. */
  tone?: 'danger'
  /**
   * `range` is the text to replace — the `/query` for the slash menu, and
   * nothing for the node menu, which acts on the current selection.
   */
  run: (editor: Editor, range?: Range) => void
}

const ICON = 16

/** Runs a command, first deleting the trigger text when there is any. */
function at(editor: Editor, range?: Range) {
  const chain = editor.chain().focus()
  return range ? chain.deleteRange(range) : chain
}

/**
 * Same, but leaves the list first when the target is a list item.
 *
 * The schema will not hold a heading, quote or code block inside a list item, so
 * the conversion would otherwise fail silently — a menu entry that does nothing
 * is worse than one that is absent.
 */
function convert(editor: Editor, range?: Range) {
  const chain = at(editor, range)
  return editor.isActive('listItem') ? chain.liftListItem('listItem') : chain
}

/**
 * The one command list, shared by the slash menu and (from Phase 3) the node
 * menu, so the two can never drift apart.
 */
export const RICHTEXT_COMMANDS: RichtextCommand[] = [
  {
    id: 'paragraph',
    group: 'turnInto',
    title: 'Text',
    aliases: ['paragraph', 'p', 'body', 'plain'],
    icon: <Paragraph size={ICON} />,
    run: (editor, range) => convert(editor, range).setParagraph().run(),
  },
  {
    id: 'heading2',
    group: 'turnInto',
    title: 'Heading 2',
    aliases: ['h2', 'heading', 'title', 'subtitle'],
    icon: <TextHTwo size={ICON} />,
    run: (editor, range) => convert(editor, range).setHeading({ level: 2 }).run(),
  },
  {
    id: 'heading3',
    group: 'turnInto',
    title: 'Heading 3',
    aliases: ['h3', 'heading', 'subheading'],
    icon: <TextHThree size={ICON} />,
    run: (editor, range) => convert(editor, range).setHeading({ level: 3 }).run(),
  },
  {
    id: 'bulletList',
    group: 'turnInto',
    title: 'Bullet list',
    aliases: ['ul', 'unordered', 'bullets', 'list'],
    icon: <ListBullets size={ICON} />,
    run: (editor, range) => at(editor, range).toggleBulletList().run(),
  },
  {
    id: 'orderedList',
    group: 'turnInto',
    title: 'Numbered list',
    aliases: ['ol', 'ordered', 'numbers', 'list'],
    icon: <ListNumbers size={ICON} />,
    run: (editor, range) => at(editor, range).toggleOrderedList().run(),
  },
  {
    id: 'blockquote',
    group: 'turnInto',
    title: 'Quote',
    aliases: ['blockquote', 'citation'],
    icon: <Quotes size={ICON} />,
    run: (editor, range) => convert(editor, range).toggleBlockquote().run(),
  },
  {
    id: 'codeBlock',
    group: 'turnInto',
    title: 'Code block',
    aliases: ['code', 'pre', 'snippet'],
    icon: <Code size={ICON} />,
    run: (editor, range) => convert(editor, range).toggleCodeBlock().run(),
  },
  {
    id: 'divider',
    group: 'insert',
    title: 'Divider',
    aliases: ['hr', 'rule', 'separator', 'line'],
    icon: <Minus size={ICON} />,
    run: (editor, range) => at(editor, range).setHorizontalRule().run(),
  },
  {
    id: 'image',
    group: 'insert',
    title: 'Image',
    aliases: ['img', 'picture', 'photo'],
    icon: <ImageSquare size={ICON} />,
    // Until the media pipeline lands the node is inserted empty, which is still
    // better than the command being absent from a menu that claims to list what
    // the editor can do.
    run: (editor, range) => at(editor, range).setImage({ src: '' }).run(),
  },
]

/** The conversions the node menu offers under "Turn into". */
export const TURN_INTO_COMMANDS = RICHTEXT_COMMANDS.filter((c) => c.group === 'turnInto')

/**
 * Whole-node operations. Kept out of the slash menu, which inserts and converts
 * rather than acting on what is already there.
 */
export const NODE_ACTIONS: RichtextCommand[] = [
  {
    id: 'duplicate',
    group: 'action',
    title: 'Duplicate',
    aliases: ['copy', 'clone'],
    icon: <CopySimple size={ICON} />,
    run: (editor) => {
      const tr = duplicateHandledNode(editor.state)
      if (tr) editor.view.dispatch(tr)
      editor.commands.focus()
    },
  },
  {
    id: 'delete',
    group: 'action',
    tone: 'danger',
    title: 'Delete',
    aliases: ['remove'],
    icon: <Trash size={ICON} />,
    run: (editor) => {
      const tr = deleteHandledNode(editor.state)
      if (tr) editor.view.dispatch(tr)
      editor.commands.focus()
    },
  },
]

/**
 * Prefix-and-substring matching rather than fuzzy: predictable beats clever for
 * a menu the user drives by typing a couple of characters and pressing Enter.
 *
 * Title matches sort ahead of alias-only matches so the first item — the one
 * Enter selects — is the obvious one.
 */
export function filterCommands(
  query: string,
  commands: RichtextCommand[] = RICHTEXT_COMMANDS,
): RichtextCommand[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return [...commands]

  const byTitle: RichtextCommand[] = []
  const byAlias: RichtextCommand[] = []

  for (const command of commands) {
    if (command.title.toLowerCase().includes(needle)) byTitle.push(command)
    else if (command.aliases.some((alias) => alias.toLowerCase().startsWith(needle))) {
      byAlias.push(command)
    }
  }

  return [...byTitle, ...byAlias]
}
