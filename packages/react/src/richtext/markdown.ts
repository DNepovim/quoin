import {
  defaultMarkdownSerializer,
  MarkdownParser,
  MarkdownSerializer,
  type MarkdownSerializerState,
} from '@tiptap/pm/markdown'
import {
  DOMSerializer,
  DOMParser as ProseMirrorDOMParser,
  type Node as ProseMirrorNode,
} from '@tiptap/pm/model'
import MarkdownIt from 'markdown-it'
import { richtextSchema } from './extensions'

const schema = richtextSchema()

/**
 * Serialiser options are pinned rather than left to prosemirror-markdown's
 * defaults: a default that changes in a minor release would rewrite every
 * content file in the repo on the next save.
 */
const SERIALIZE_OPTIONS = { tightLists: true } as const

/* -------------------------------------------------------------------------- */
/* Serialise: ProseMirror → Markdown                                          */
/* -------------------------------------------------------------------------- */

/**
 * Node names differ from prosemirror-markdown's own schema (`bulletList` vs
 * `bullet_list`), so the map is written out rather than borrowed wholesale.
 */
const serializerNodes: Record<
  string,
  (
    state: MarkdownSerializerState,
    node: ProseMirrorNode,
    parent: ProseMirrorNode,
    index: number,
  ) => void
> = {
  // Escaping stays on: Markdown punctuation an author typed as prose must come
  // back as prose. Only code blocks opt out, below.
  text: (state, node) => state.text(node.text ?? ''),

  paragraph: (state, node) => {
    state.renderInline(node)
    state.closeBlock(node)
  },

  heading: (state, node) => {
    state.write(`${state.repeat('#', node.attrs.level as number)} `)
    state.renderInline(node)
    state.closeBlock(node)
  },

  blockquote: (state, node) => {
    state.wrapBlock('> ', null, node, () => state.renderContent(node))
  },

  horizontalRule: (state, node) => {
    state.write('---')
    state.closeBlock(node)
  },

  bulletList: (state, node) => {
    state.renderList(node, '  ', () => '- ')
  },

  orderedList: (state, node) => {
    const start = (node.attrs.start as number | null) ?? 1
    const maxWidth = String(start + node.childCount - 1).length
    const indent = state.repeat(' ', maxWidth + 2)
    state.renderList(node, indent, (i) => {
      const label = String(start + i)
      return `${state.repeat(' ', maxWidth - label.length)}${label}. `
    })
  },

  listItem: (state, node) => state.renderContent(node),

  codeBlock: (state, node) => {
    const language = (node.attrs.language as string | null) ?? ''
    state.write(`\`\`\`${language}\n`)
    state.text(node.textContent, false)
    state.ensureNewLine()
    state.write('```')
    state.closeBlock(node)
  },

  image: (state, node) => {
    const alt = state.esc((node.attrs.alt as string | null) ?? '')
    const src = (node.attrs.src as string).replace(/[()]/g, '\\$&')
    const title = node.attrs.title as string | null
    state.write(`![${alt}](${src}${title ? ` "${title.replace(/"/g, '\\"')}"` : ''})`)
  },

  hardBreak: (state, node, parent, index) => {
    // A trailing break before the end of a block would serialise to a dangling
    // backslash, so only emit one when more content follows.
    for (let i = index + 1; i < parent.childCount; i++) {
      if (parent.child(i).type !== node.type) {
        state.write('\\\n')
        return
      }
    }
  },
}

const serializerMarks: MarkdownSerializer['marks'] = {
  // The delimiters are spelled out because the exact characters end up in the
  // user's repository.
  bold: { open: '**', close: '**', mixable: true, expelEnclosingWhitespace: true },
  italic: { open: '*', close: '*', mixable: true, expelEnclosingWhitespace: true },
  strike: { open: '~~', close: '~~', mixable: true, expelEnclosingWhitespace: true },
  // `code` counts the backticks it needs and `link` decides between `<url>` and
  // `[label](url)`; both are intricate enough to be worth borrowing rather than
  // reimplementing.
  code: defaultMarkdownSerializer.marks.code!,
  link: defaultMarkdownSerializer.marks.link!,
}

const serializer = new MarkdownSerializer(serializerNodes, serializerMarks)

/** Serialises a ProseMirror document to the Markdown that gets stored in git. */
export function docToMarkdown(doc: ProseMirrorNode): string {
  // An empty document serialises to a trailing newline; the stored empty value
  // must be '' so `fieldPlaceholder()` treats the field as empty.
  return serializer.serialize(doc, SERIALIZE_OPTIONS).replace(/\n+$/, '')
}

/* -------------------------------------------------------------------------- */
/* Parse: Markdown → ProseMirror                                              */
/* -------------------------------------------------------------------------- */

// `html: false` keeps raw HTML out of the document entirely — the bounded
// schema is what sanitises stored content (spec §3.4). Strikethrough is not in
// the commonmark preset and has to be enabled explicitly.
const tokenizer = MarkdownIt('commonmark', { html: false }).enable('strikethrough')

const parser = new MarkdownParser(schema, tokenizer, {
  paragraph: { block: 'paragraph' },
  heading: { block: 'heading', getAttrs: (tok) => ({ level: Number(tok.tag.slice(1)) }) },
  blockquote: { block: 'blockquote' },
  bullet_list: { block: 'bulletList' },
  ordered_list: {
    block: 'orderedList',
    getAttrs: (tok) => ({ start: Number(tok.attrGet('start') ?? 1) }),
  },
  list_item: { block: 'listItem' },
  code_block: { block: 'codeBlock', noCloseToken: true },
  fence: {
    block: 'codeBlock',
    getAttrs: (tok) => ({ language: tok.info || null }),
    noCloseToken: true,
  },
  hr: { node: 'horizontalRule' },
  hardbreak: { node: 'hardBreak' },
  image: {
    node: 'image',
    getAttrs: (tok) => ({
      src: tok.attrGet('src'),
      title: tok.attrGet('title') || null,
      alt: tok.children?.[0]?.content || null,
    }),
  },
  strong: { mark: 'bold' },
  em: { mark: 'italic' },
  s: { mark: 'strike' },
  code_inline: { mark: 'code', noCloseToken: true },
  link: {
    mark: 'link',
    getAttrs: (tok) => ({ href: tok.attrGet('href'), title: tok.attrGet('title') || null }),
  },
})

/** Parses stored Markdown into a ProseMirror document. */
export function markdownToDoc(md: string): ProseMirrorNode {
  return parser.parse(md)
}

/** Parses stored Markdown into the JSON shape Tiptap's `setContent` accepts. */
export function markdownToJSON(md: string): Record<string, unknown> {
  return markdownToDoc(md).toJSON() as Record<string, unknown>
}

/* -------------------------------------------------------------------------- */
/* HTML bridges                                                               */
/* -------------------------------------------------------------------------- */

function ownerDocument(): Document {
  if (typeof document === 'undefined') {
    throw new Error('quoin: markdown↔HTML conversion needs a DOM. In Node, run it under jsdom.')
  }
  return document
}

/**
 * Renders stored Markdown to the HTML the public site displays.
 *
 * Everything passes through the bounded schema, so this doubles as the
 * sanitisation boundary for content that arrived via a pull request.
 */
export function markdownToHtml(md: string): string {
  // Parsing '' yields a document holding one empty paragraph, which would
  // render as `<p></p>` and give an empty field a stray blank line on the site.
  if (!md.trim()) return ''
  const doc = markdownToDoc(md)
  const container = ownerDocument().createElement('div')
  container.appendChild(DOMSerializer.fromSchema(schema).serializeFragment(doc.content))
  return container.innerHTML
}

/**
 * Converts legacy HTML content to Markdown, for the one-time migration.
 *
 * Lossy by design: anything outside the bounded schema — `<u>` first among
 * them — is dropped here rather than stored in a form Markdown cannot express.
 */
export function htmlToMarkdown(html: string): string {
  const container = ownerDocument().createElement('div')
  container.innerHTML = html
  const doc = ProseMirrorDOMParser.fromSchema(schema).parse(container)
  return docToMarkdown(doc)
}
