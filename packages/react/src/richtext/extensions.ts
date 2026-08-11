import { Extension, getSchema, type Extensions } from '@tiptap/core'
import Image from '@tiptap/extension-image'
import Link from '@tiptap/extension-link'
import Placeholder from '@tiptap/extension-placeholder'
import type { Schema } from '@tiptap/pm/model'
import { trailingNode } from '@tiptap/pm/trailing-node'
import StarterKit from '@tiptap/starter-kit'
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
}

/**
 * The one bounded extension list.
 *
 * Everything that touches richtext — the editor, the Markdown serialiser, the
 * public renderer and the paste handler — builds from this. A second list would
 * drift and produce content that saves but does not load.
 *
 * The set is bounded by what Markdown can express (spec §3.1). Notably absent:
 * underline, text colour and alignment.
 */
export function richtextExtensions(opts: RichtextExtensionOpts = {}): Extensions {
  return [
    StarterKit.configure({
      // The store owns undo/redo (spec §9/D7). Leaving ProseMirror's history on
      // gives two stacks that diverge without ever erroring.
      history: false,
      heading: { levels: opts.headingLevels ?? [2, 3] },
      // The line shown while dragging a block. Thick enough to read as a
      // drop target rather than a caret.
      dropcursor: { color: '#93b685', width: 3 },
    }),
    Link.extend({
      addAttributes() {
        return {
          ...this.parent?.(),
          // Markdown links carry an optional title — `[a](url "Title")` — which
          // the stock extension has no attribute for, so it would be dropped on
          // every save.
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
    // Markdown images are inline content; the extension defaults to a block
    // node, which leaves `![alt](src)` nowhere to go inside a paragraph.
    Image.configure({ inline: true }),
    Placeholder.configure({ placeholder: opts.placeholder ?? '' }),
    // Guarantees a paragraph after a trailing block node, so clicking below a
    // code block, image or divider still gives a caret rather than leaving the
    // end of the document unreachable.
    Extension.create({
      name: 'quoinTrailingNode',
      addProseMirrorPlugins() {
        return [trailingNode({ nodeName: 'paragraph' })]
      },
    }),
  ]
}

/** The ProseMirror schema behind {@link richtextExtensions}. */
export function richtextSchema(opts: RichtextExtensionOpts = {}): Schema {
  return getSchema(richtextExtensions(opts))
}
