import { describe, expect, it } from 'vitest'
import { looksLikeMarkdown, sanitizePastedHtml } from './paste'

/**
 * Trimmed from what these applications actually put on the clipboard. Hand-written
 * fixtures pass while the real payloads fail, because the real ones carry style
 * blocks, mso-* declarations and font spans that hand-written ones never do.
 */
const GOOGLE_DOCS = `<meta charset="utf-8"><b style="font-weight:normal" id="docs-internal-guid-1a2b"><p dir="ltr" style="line-height:1.38;margin-top:0pt;margin-bottom:0pt;"><span style="font-size:11pt;font-family:Arial;color:#000000;font-weight:400;">Plain sentence </span><span style="font-size:11pt;font-family:Arial;font-weight:700;">bold bit</span></p></b>`

const WORD = `<html xmlns:o="urn:schemas-microsoft-com:office:office"><head><style><!--
 /* Font Definitions */
 @font-face {font-family:"Cambria Math";}
 p.MsoNormal {mso-style-parent:"";font-size:12.0pt;}
--></style></head><body lang="EN-GB"><p class="MsoNormal"><span style='font-size:14.0pt;color:#7F7F7F'>Looks like a heading</span></p></body></html>`

describe('sanitizePastedHtml', () => {
  it('strips presentational attributes', () => {
    const out = sanitizePastedHtml('<p style="color:red" class="x" id="y" data-k="v">hi</p>')
    expect(out).not.toContain('style=')
    expect(out).not.toContain('class=')
    expect(out).not.toContain('id=')
    expect(out).not.toContain('data-k')
    expect(out).toContain('hi')
  })

  it('strips event-handler attributes', () => {
    const out = sanitizePastedHtml('<p onclick="alert(1)" onmouseover="x()">hi</p>')
    expect(out).not.toContain('onclick')
    expect(out).not.toContain('onmouseover')
  })

  it('removes script and style elements entirely, content included', () => {
    // The bounded schema drops unknown *nodes*, but a surviving <style> would
    // have its CSS parsed as text and pasted in as prose.
    const out = sanitizePastedHtml('<style>p{color:red}</style><p>hi</p><script>alert(1)</script>')
    expect(out).not.toContain('color:red')
    expect(out).not.toContain('alert(1)')
    expect(out).toContain('hi')
  })

  it('keeps semantic structure', () => {
    const out = sanitizePastedHtml('<h2 style="font-size:40px">Title</h2><p><strong>b</strong></p>')
    expect(out).toContain('<h2')
    expect(out).toContain('<strong>')
  })

  it('keeps link hrefs while dropping their styling', () => {
    const out = sanitizePastedHtml('<a href="https://example.com" style="color:blue">x</a>')
    expect(out).toContain('href="https://example.com"')
    expect(out).not.toContain('style=')
  })

  it('handles a real Google Docs payload', () => {
    const out = sanitizePastedHtml(GOOGLE_DOCS)
    expect(out).not.toContain('style=')
    expect(out).not.toContain('docs-internal-guid')
    expect(out).toContain('Plain sentence')
    expect(out).toContain('bold bit')
  })

  it('handles a real Word payload without leaking its stylesheet', () => {
    const out = sanitizePastedHtml(WORD)
    expect(out).not.toContain('mso-style-parent')
    expect(out).not.toContain('Cambria Math')
    expect(out).not.toContain('MsoNormal')
    expect(out).toContain('Looks like a heading')
  })

  it('does not promote a big bold span to a heading', () => {
    // Appearance is discarded, semantics preserved: a 14pt grey span is prose.
    const out = sanitizePastedHtml(WORD)
    expect(out).not.toContain('<h1')
    expect(out).not.toContain('<h2')
  })
})

describe('looksLikeMarkdown', () => {
  it('recognises block-level structure', () => {
    expect(looksLikeMarkdown('# Heading')).toBe(true)
    expect(looksLikeMarkdown('## Heading')).toBe(true)
    expect(looksLikeMarkdown('- one\n- two')).toBe(true)
    expect(looksLikeMarkdown('* one\n* two')).toBe(true)
    expect(looksLikeMarkdown('1. one\n2. two')).toBe(true)
    expect(looksLikeMarkdown('> quoted')).toBe(true)
    expect(looksLikeMarkdown('```ts\ncode\n```')).toBe(true)
    expect(looksLikeMarkdown('Intro line\n\n## Later heading')).toBe(true)
  })

  it('leaves prose that merely contains punctuation alone', () => {
    // The false positive is the one that would annoy users daily.
    expect(looksLikeMarkdown('a * b and c_d')).toBe(false)
    expect(looksLikeMarkdown('2 * 3 = 6')).toBe(false)
    expect(looksLikeMarkdown('see the #hashtag inline')).toBe(false)
    expect(looksLikeMarkdown('rate is 5-10 per hour')).toBe(false)
    expect(looksLikeMarkdown('the file is a_b_c.txt')).toBe(false)
    expect(looksLikeMarkdown('')).toBe(false)
    expect(looksLikeMarkdown('Just an ordinary sentence.')).toBe(false)
  })
})
