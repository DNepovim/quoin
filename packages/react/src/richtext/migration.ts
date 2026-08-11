import { htmlToMarkdown } from './markdown'

/** Tags the bounded Markdown schema can represent. Anything else is dropped. */
const REPRESENTABLE = new Set([
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'strong',
  'b',
  'em',
  'i',
  's',
  'strike',
  'del',
  'code',
  'pre',
  'a',
  'ul',
  'ol',
  'li',
  'blockquote',
  'hr',
  'img',
  'br',
  'div',
  'span',
])

/** Tags that carry no meaning of their own and so are not reported as a loss. */
const STRUCTURAL = new Set(['div'])

export interface RichtextMigration {
  /** The value to store. */
  markdown: string
  /** Distinct tag names whose meaning could not survive the conversion. */
  dropped: string[]
  /** True when the input was already Markdown and was returned unchanged. */
  alreadyMarkdown: boolean
}

const HAS_TAG = /<[a-z][^>]*>/i

/**
 * Converts a legacy HTML richtext value to Markdown, reporting what was lost.
 *
 * Safe to run more than once: a value that is already Markdown is returned
 * untouched, because parsing it as HTML would escape its punctuation and strip
 * its formatting.
 */
export function migrateRichtextHtml(value: string): RichtextMigration {
  if (!value.trim() || !HAS_TAG.test(value)) {
    return { markdown: value, dropped: [], alreadyMarkdown: true }
  }

  const container = document.createElement('div')
  container.innerHTML = value

  const dropped = new Set<string>()
  for (const element of container.querySelectorAll('*')) {
    const tag = element.tagName.toLowerCase()
    if (STRUCTURAL.has(tag)) continue
    // A <span> carrying presentation (a colour, a font size) loses that
    // presentation; a bare <span> loses nothing worth reporting.
    if (tag === 'span' && !element.attributes.length) continue
    if (!REPRESENTABLE.has(tag) || tag === 'span') dropped.add(tag)
  }

  return {
    markdown: htmlToMarkdown(value),
    dropped: [...dropped],
    alreadyMarkdown: false,
  }
}
