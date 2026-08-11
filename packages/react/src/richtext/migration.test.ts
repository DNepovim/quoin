import { describe, expect, it } from 'vitest'
import { migrateRichtextHtml } from './migration'

describe('migrateRichtextHtml', () => {
  it('converts legacy HTML to Markdown', () => {
    expect(migrateRichtextHtml('<p>hi <strong>there</strong></p>').markdown).toBe('hi **there**')
    expect(migrateRichtextHtml('<h2>Two</h2><p>body</p>').markdown).toBe('## Two\n\nbody')
  })

  it('leaves content that is already Markdown untouched', () => {
    // The migration must be safe to run twice: converting Markdown as if it
    // were HTML would escape its punctuation and destroy the formatting.
    const md = 'hi **there** and 2 * 3'
    const result = migrateRichtextHtml(md)
    expect(result.markdown).toBe(md)
    expect(result.alreadyMarkdown).toBe(true)
  })

  it('treats an empty value as already migrated', () => {
    expect(migrateRichtextHtml('').markdown).toBe('')
    expect(migrateRichtextHtml('').alreadyMarkdown).toBe(true)
  })

  it('reports tags dropped because Markdown cannot express them', () => {
    const result = migrateRichtextHtml('<p>a <u>underlined</u> b</p>')
    expect(result.markdown).toBe('a underlined b')
    expect(result.dropped).toEqual(['u'])
  })

  it('reports every distinct dropped tag once', () => {
    const result = migrateRichtextHtml(
      '<p><u>a</u> <span style="color:red">b</span> <u>c</u></p><table><tr><td>d</td></tr></table>',
    )
    expect(result.dropped).toContain('u')
    expect(result.dropped).toContain('span')
    expect(result.dropped).toContain('table')
    expect(result.dropped.filter((t) => t === 'u')).toHaveLength(1)
  })

  it('reports nothing dropped for content the schema fully models', () => {
    const result = migrateRichtextHtml('<p>a <em>b</em> <a href="https://x.com">c</a></p>')
    expect(result.dropped).toEqual([])
    expect(result.alreadyMarkdown).toBe(false)
  })

  it('does not carry a javascript: link through the migration', () => {
    const result = migrateRichtextHtml('<p><a href="javascript:alert(1)">x</a></p>')
    expect(result.markdown).not.toContain('javascript:')
  })
})
