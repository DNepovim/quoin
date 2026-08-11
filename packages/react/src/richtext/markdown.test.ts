import { describe, expect, it } from 'vitest'
import { docToMarkdown, htmlToMarkdown, markdownToDoc, markdownToHtml } from './markdown'

/** `md` must survive parse → serialise byte-identically. */
const roundTrips = (md: string) => docToMarkdown(markdownToDoc(md))

describe('markdown round-trip', () => {
  const cases: Array<[name: string, md: string]> = [
    ['paragraph', 'Just some prose.'],
    ['heading 2', '## Two'],
    ['heading 3', '### Three'],
    ['bold', 'a **bold** word'],
    ['italic', 'a *italic* word'],
    ['strikethrough', 'a ~~struck~~ word'],
    ['inline code', 'a `code` word'],
    ['link', 'see [the label](https://example.com)'],
    ['link with title', 'see [label](https://example.com "Title")'],
    ['bullet list', '- a\n- b'],
    ['ordered list', '1. a\n2. b'],
    ['blockquote', '> quoted'],
    ['code block with language', '```ts\nconst a = 1\n```'],
    ['code block without language', '```\nplain\n```'],
    ['horizontal rule', '---'],
    ['image', '![alt text](/img.png)'],
    ['hard break', 'line one\\\nline two'],
    ['nested lists', '- a\n  - a1\n- b'],
    ['link inside bold inside a list', '- **bold [link](https://example.com)**'],
    ['multiple blocks', '## Title\n\nA paragraph.\n\n- one\n- two'],
  ]

  for (const [name, md] of cases) {
    it(`round-trips ${name}`, () => {
      expect(roundTrips(md)).toBe(md)
    })
  }
})

describe('markdown escaping', () => {
  // Markdown punctuation typed as prose must come back as prose, not as
  // formatting. If this regresses, authors' text silently changes meaning.
  const cases: Array<[name: string, text: string]> = [
    ['asterisk', 'a \\* b'],
    ['underscore', 'a \\_ b'],
    ['hash at line start', '\\# not a heading'],
    ['backtick', 'a \\` b'],
    ['brackets', 'a \\[not a link\\] b'],
  ]

  for (const [name, text] of cases) {
    it(`round-trips an escaped ${name}`, () => {
      expect(roundTrips(text)).toBe(text)
    })
  }

  it('preserves the literal text through a parse', () => {
    expect(markdownToDoc('a \\* b').textContent).toBe('a * b')
  })
})

describe('what Markdown cannot keep apart', () => {
  it('merges two adjacent lists of the same type into one', () => {
    // A property of the format, not a defect: there is no syntax that separates
    // them. Recorded so the behaviour is a known cost of Markdown storage — see
    // duplicateTopLevelNode, which appends items rather than fighting it.
    const doc = markdownToDoc('- a\n- b\n\n\n- c\n- d')
    expect(doc.childCount).toBe(1)
    expect(docToMarkdown(doc)).toBe('- a\n- b\n- c\n- d')
  })
})

describe('docToMarkdown', () => {
  it('serialises an empty document to an empty string', () => {
    // `fieldPlaceholder()` in @quoin/core decides a field is empty by comparing
    // to ''. Emitting '\n' or '<p></p>' here makes every empty richtext field
    // look filled and suppresses its placeholder.
    expect(docToMarkdown(markdownToDoc(''))).toBe('')
  })

  it('is stable across repeated calls', () => {
    // Non-deterministic serialisation rewrites every content file on every save,
    // which is worse in git than the HTML this replaces.
    const doc = markdownToDoc('## Title\n\n- a\n- b\n\nSome *prose*.')
    const first = docToMarkdown(doc)
    for (let i = 0; i < 5; i++) expect(docToMarkdown(doc)).toBe(first)
  })
})

describe('markdownToHtml', () => {
  it('renders marks as HTML elements', () => {
    expect(markdownToHtml('hi **there**')).toBe('<p>hi <strong>there</strong></p>')
  })

  it('renders headings at their level', () => {
    expect(markdownToHtml('## Two')).toBe('<h2>Two</h2>')
  })

  it('renders an empty document as an empty string', () => {
    expect(markdownToHtml('')).toBe('')
  })

  it('adds rel="noopener noreferrer" to links', () => {
    expect(markdownToHtml('[a](https://example.com)')).toContain('rel="noopener noreferrer"')
  })

  it('does not force links to open in a new tab', () => {
    // Where a link opens is the site's decision, and Markdown cannot express it.
    expect(markdownToHtml('[a](https://example.com)')).not.toContain('target=')
  })

  it('does not pass raw HTML through', () => {
    // The bounded schema is the sanitiser (spec §3.4): content can arrive via a
    // pull request from someone who is not the author, and the public site
    // renders it with dangerouslySetInnerHTML.
    const html = markdownToHtml('before <script>alert(1)</script> after')
    expect(html).not.toContain('<script')
    expect(html).toContain('before')
  })

  it('never emits a javascript: href', () => {
    // The URL may survive as inert literal text; what must never happen is it
    // becoming a live href.
    expect(markdownToHtml('[x](javascript:alert%281%29)')).not.toContain('href="javascript:')
  })
})

describe('htmlToMarkdown', () => {
  it('converts the marks the old HTML storage produced', () => {
    expect(htmlToMarkdown('<p>hi <strong>there</strong></p>')).toBe('hi **there**')
    expect(htmlToMarkdown('<h2>Two</h2>')).toBe('## Two')
    expect(htmlToMarkdown('<ul><li><p>a</p></li><li><p>b</p></li></ul>')).toBe('- a\n- b')
  })

  it('drops underline, which has no Markdown representation', () => {
    // Spec D3/§3.3: the migration is lossy here by design, and the script
    // reports each loss rather than silently discarding it.
    expect(htmlToMarkdown('<p>a <u>underlined</u> b</p>')).toBe('a underlined b')
  })

  it('escapes Markdown punctuation that appeared as literal text in the HTML', () => {
    // Which is why the migration script must not run twice over the same value:
    // detecting already-migrated content is the script's job (Task 0.5), not
    // this function's.
    expect(htmlToMarkdown('<p>2 * 3</p>')).toBe('2 \\* 3')
  })
})
