import {
  Code,
  ImageSquare,
  ListBullets,
  ListNumbers,
  Minus,
  Paragraph,
  Quotes,
  TextHThree,
  TextHTwo,
} from '@phosphor-icons/react'
import type { Editor, Range } from '@tiptap/core'
import type { ReactNode } from 'react'

export interface RichtextCommand {
  id: string
  title: string
  /** Extra terms that should find this command, e.g. `h2` for Heading 2. */
  aliases: string[]
  icon: ReactNode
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
 * The one command list, shared by the slash menu and (from Phase 3) the node
 * menu, so the two can never drift apart.
 */
export const RICHTEXT_COMMANDS: RichtextCommand[] = [
  {
    id: 'paragraph',
    title: 'Text',
    aliases: ['paragraph', 'p', 'body', 'plain'],
    icon: <Paragraph size={ICON} />,
    run: (editor, range) => at(editor, range).setParagraph().run(),
  },
  {
    id: 'heading2',
    title: 'Heading 2',
    aliases: ['h2', 'heading', 'title', 'subtitle'],
    icon: <TextHTwo size={ICON} />,
    run: (editor, range) => at(editor, range).setHeading({ level: 2 }).run(),
  },
  {
    id: 'heading3',
    title: 'Heading 3',
    aliases: ['h3', 'heading', 'subheading'],
    icon: <TextHThree size={ICON} />,
    run: (editor, range) => at(editor, range).setHeading({ level: 3 }).run(),
  },
  {
    id: 'bulletList',
    title: 'Bullet list',
    aliases: ['ul', 'unordered', 'bullets', 'list'],
    icon: <ListBullets size={ICON} />,
    run: (editor, range) => at(editor, range).toggleBulletList().run(),
  },
  {
    id: 'orderedList',
    title: 'Numbered list',
    aliases: ['ol', 'ordered', 'numbers', 'list'],
    icon: <ListNumbers size={ICON} />,
    run: (editor, range) => at(editor, range).toggleOrderedList().run(),
  },
  {
    id: 'blockquote',
    title: 'Quote',
    aliases: ['blockquote', 'citation'],
    icon: <Quotes size={ICON} />,
    run: (editor, range) => at(editor, range).toggleBlockquote().run(),
  },
  {
    id: 'codeBlock',
    title: 'Code block',
    aliases: ['code', 'pre', 'snippet'],
    icon: <Code size={ICON} />,
    run: (editor, range) => at(editor, range).toggleCodeBlock().run(),
  },
  {
    id: 'divider',
    title: 'Divider',
    aliases: ['hr', 'rule', 'separator', 'line'],
    icon: <Minus size={ICON} />,
    run: (editor, range) => at(editor, range).setHorizontalRule().run(),
  },
  {
    id: 'image',
    title: 'Image',
    aliases: ['img', 'picture', 'photo'],
    icon: <ImageSquare size={ICON} />,
    // Until the media pipeline lands the node is inserted empty, which is still
    // better than the command being absent from a menu that claims to list what
    // the editor can do.
    run: (editor, range) => at(editor, range).setImage({ src: '' }).run(),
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
