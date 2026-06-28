import { describe, expect, it } from 'vitest'
import { parseDocument, serializeDocument } from './serialize'

describe('serializeDocument / parseDocument', () => {
  it('round-trips JSON', () => {
    const data = { title: 'Hi', views: 3, nested: { a: 1 } }
    const raw = serializeDocument(data, 'json')
    expect(JSON.parse(raw)).toEqual(data)
    expect(parseDocument(raw, 'json')).toEqual(data)
  })

  it('serializes MDX with frontmatter + body', () => {
    const data = { title: 'Hi', draft: false, body: '# Heading\n\ntext' }
    const raw = serializeDocument(data, 'mdx')
    expect(raw.startsWith('---')).toBe(true)
    expect(raw).toContain('title: Hi')
    expect(raw).toContain('# Heading')
  })

  it('round-trips MDX (frontmatter fields + body)', () => {
    const data = { title: 'Hi', draft: true, body: 'hello world' }
    const raw = serializeDocument(data, 'mdx')
    expect(parseDocument(raw, 'mdx')).toEqual(data)
  })
})
