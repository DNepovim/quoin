import type { RichTextMark, RichTextNode } from '@quoin/core'
import { Extension, getSchema, Node, type Extensions } from '@tiptap/core'
import Image from '@tiptap/extension-image'
import Link from '@tiptap/extension-link'
import Placeholder from '@tiptap/extension-placeholder'
import type { Schema } from '@tiptap/pm/model'
import { trailingNode } from '@tiptap/pm/trailing-node'
import StarterKit from '@tiptap/starter-kit'
import type { RichtextCommand } from './commands'
import { isAllowedHref } from './link'

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6

export interface RichtextExtensionOpts {
  /**
   * Heading levels the editor may produce. Defaults to `[2, 3]` — a document's
   * H1 is normally the entry's `title` field, so body copy emitting a second H1
   * is a document-outline bug.
   */
  headingLevels?: HeadingLevel[]
  /** Shown on the empty first line. Resolve it with `fieldPlaceholder()`. */
  placeholder?: string
  /** A single paragraph, for excerpts and captions. */
  inline?: boolean
  /** Marks the field allows. Omitted means all of them; `[]` means none. */
  marks?: RichTextMark[]
  /** Block types the field allows. Omitted means all of them; `[]` means none. */
  nodes?: RichTextNode[]
}

/** Canonical order, so a restricted toolbar keeps the same reading order. */
const ALL_MARKS: RichTextMark[] = ['bold', 'italic', 'strike', 'code', 'link']

/** StarterKit's option name for each restrictable block type. */
const NODE_OPTIONS: Record<RichTextNode, string | null> = {
  heading: 'heading',
  bulletList: 'bulletList',
  orderedList: 'orderedList',
  blockquote: 'blockquote',
  codeBlock: 'codeBlock',
  horizontalRule: 'horizontalRule',
  // Not part of StarterKit; its extension is simply left out instead.
  image: null,
}

const MARK_OPTIONS: Record<Exclude<RichTextMark, 'link'>, string> = {
  bold: 'bold',
  italic: 'italic',
  strike: 'strike',
  code: 'code',
}

function allows<T extends string>(allowed: T[] | undefined, value: T): boolean {
  return allowed === undefined || allowed.includes(value)
}

/** Canonical order for block types, matching the toolbar's reading order. */
const ALL_NODES: RichTextNode[] = [
  'heading',
  'bulletList',
  'orderedList',
  'blockquote',
  'codeBlock',
  'horizontalRule',
  'image',
]

/** The block types a field offers. An inline field offers none. */
export function allowedNodes(opts: RichtextExtensionOpts = {}): RichTextNode[] {
  if (opts.inline) return []
  return ALL_NODES.filter((node) => allows(opts.nodes, node))
}

/** The marks a field offers, in canonical order. */
export function allowedMarks(opts: RichtextExtensionOpts = {}): RichTextMark[] {
  return ALL_MARKS.filter((mark) => allows(opts.marks, mark))
}

/**
 * The commands a field offers.
 *
 * An inline field offers none — it holds one paragraph, so there is nothing to
 * insert or convert. Otherwise `paragraph` always survives, so a block can be
 * turned back into plain text whatever else is restricted.
 */
export function allowedCommands(
  commands: RichtextCommand[],
  opts: RichtextExtensionOpts = {},
): RichtextCommand[] {
  if (opts.inline) return []
  return commands.filter((command) => {
    const node = COMMAND_NODES[command.id]
    return node === undefined || allows(opts.nodes, node)
  })
}

/** Which block type each command produces; absent means it always applies. */
const COMMAND_NODES: Record<string, RichTextNode | undefined> = {
  paragraph: undefined,
  heading2: 'heading',
  heading3: 'heading',
  bulletList: 'bulletList',
  orderedList: 'orderedList',
  blockquote: 'blockquote',
  codeBlock: 'codeBlock',
  divider: 'horizontalRule',
  image: 'image',
}

/**
 * The one bounded extension list.
 *
 * Everything that touches richtext — the editor, the Markdown serialiser, the
 * public renderer and the paste handler — builds from this. A second list would
 * drift and produce content that saves but does not load.
 *
 * The set is bounded by what Markdown can express (spec §3.1) and narrowed
 * further by the field's own `marks`/`nodes`/`inline`. Because the *schema* is
 * narrowed rather than only the toolbar, a restricted field cannot acquire
 * disallowed content by paste or by import either.
 */
export function richtextExtensions(opts: RichtextExtensionOpts = {}): Extensions {
  const starterKit: Record<string, unknown> = {
    // The store owns undo/redo (spec §9/D7). Leaving ProseMirror's history on
    // gives two stacks that diverge without ever erroring.
    history: false,
    // The line shown while dragging a block. Thick enough to read as a drop
    // target rather than a caret.
    dropcursor: { color: '#93b685', width: 3 },
  }

  for (const [node, option] of Object.entries(NODE_OPTIONS)) {
    if (!option) continue
    starterKit[option] = allows(opts.nodes, node as RichTextNode) ? undefined : false
  }
  if (starterKit.heading !== false) {
    starterKit.heading = { levels: opts.headingLevels ?? [2, 3] }
  }
  // A list without its item type is not a list.
  if (starterKit.bulletList === false && starterKit.orderedList === false) {
    starterKit.listItem = false
  }

  for (const [mark, option] of Object.entries(MARK_OPTIONS)) {
    if (!allows(opts.marks, mark as RichTextMark)) starterKit[option] = false
  }

  // The replacement top node is added below.
  if (opts.inline) starterKit.document = false

  const extensions: Extensions = [StarterKit.configure(starterKit)]

  if (allows(opts.marks, 'link')) {
    extensions.push(
      Link.extend({
        addAttributes() {
          return {
            ...this.parent?.(),
            // Markdown links carry an optional title — `[a](url "Title")` —
            // which the stock extension has no attribute for, so it would be
            // dropped on every save.
            title: { default: null },
          }
        },
      }).configure({
        openOnClick: false,
        autolink: true,
        // Pasting a URL over a selection wraps it rather than replacing it —
        // expected everywhere else, and its absence is always reported as a bug.
        linkOnPaste: true,
        validate: isAllowedHref,
        // `configure` deep-merges, so the extension's default `target: '_blank'`
        // survives unless it is explicitly nulled — and it would reach the
        // published HTML. Where a link opens belongs to the site's design, not
        // the editor's, and Markdown cannot express it either way.
        HTMLAttributes: { rel: 'noopener noreferrer', target: null },
      }),
    )
  }

  if (allows(opts.nodes, 'image')) {
    // Markdown images are inline content; the extension defaults to a block
    // node, which leaves `![alt](src)` nowhere to go inside a paragraph.
    extensions.push(Image.configure({ inline: true }))
  }

  extensions.push(Placeholder.configure({ placeholder: opts.placeholder ?? '' }))

  if (opts.inline) {
    // Constrain the document itself rather than intercepting Enter: a top node
    // holding exactly one paragraph means there is no second block to create,
    // and pasted blocks have nowhere to land.
    extensions.push(Node.create({ name: 'doc', topNode: true, content: 'paragraph' }))
  } else {
    // Guarantees a paragraph after a trailing block node, so clicking below a
    // code block, image or divider still gives a caret rather than leaving the
    // end of the document unreachable.
    extensions.push(
      Extension.create({
        name: 'quoinTrailingNode',
        addProseMirrorPlugins() {
          return [trailingNode({ nodeName: 'paragraph' })]
        },
      }),
    )
  }

  return extensions
}

/** The ProseMirror schema behind {@link richtextExtensions}. */
export function richtextSchema(opts: RichtextExtensionOpts = {}): Schema {
  return getSchema(richtextExtensions(opts))
}
