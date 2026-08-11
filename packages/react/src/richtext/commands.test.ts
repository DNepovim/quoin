import { describe, expect, it } from 'vitest'
import { filterCommands, NODE_ACTIONS, RICHTEXT_COMMANDS } from './commands'

const ids = (query: string) => filterCommands(query).map((c) => c.id)

describe('RICHTEXT_COMMANDS', () => {
  it('offers the turn-into set plus divider and image', () => {
    expect(RICHTEXT_COMMANDS.map((c) => c.id)).toEqual([
      'paragraph',
      'heading2',
      'heading3',
      'bulletList',
      'orderedList',
      'blockquote',
      'codeBlock',
      'divider',
      'image',
    ])
  })

  it('gives every command a unique id and a title', () => {
    const seen = new Set(RICHTEXT_COMMANDS.map((c) => c.id))
    expect(seen.size).toBe(RICHTEXT_COMMANDS.length)
    expect(RICHTEXT_COMMANDS.every((c) => c.title.length > 0)).toBe(true)
  })

  it('offers no underline or other command Markdown cannot express', () => {
    const titles = RICHTEXT_COMMANDS.map((c) => c.title.toLowerCase())
    expect(titles).not.toContain('underline')
  })
})

describe('NODE_ACTIONS', () => {
  it('offers duplicate and delete', () => {
    expect(NODE_ACTIONS.map((c) => c.id)).toEqual(['duplicate', 'delete'])
  })

  it('marks delete, and only delete, as destructive', () => {
    // The tone is what the node menu colours; getting it onto the wrong command
    // would mislead rather than warn.
    expect(NODE_ACTIONS.filter((c) => c.tone === 'danger').map((c) => c.id)).toEqual(['delete'])
  })
})

describe('filterCommands', () => {
  it('returns everything for an empty query', () => {
    expect(filterCommands('')).toHaveLength(RICHTEXT_COMMANDS.length)
  })

  it('matches on a title prefix', () => {
    expect(ids('head')).toEqual(['heading2', 'heading3'])
  })

  it('matches on aliases', () => {
    // `h2`, `heading` and `title` should all reach Heading 2.
    expect(ids('h2')).toContain('heading2')
    expect(ids('h3')).toContain('heading3')
    expect(ids('title')).toContain('heading2')
    expect(ids('ul')).toContain('bulletList')
    expect(ids('ol')).toContain('orderedList')
    expect(ids('quote')).toContain('blockquote')
    expect(ids('hr')).toContain('divider')
    expect(ids('img')).toContain('image')
  })

  it('ignores case', () => {
    expect(ids('HEAD')).toEqual(ids('head'))
  })

  it('ignores surrounding whitespace', () => {
    expect(ids('  head ')).toEqual(ids('head'))
  })

  it('returns nothing when there is no match', () => {
    expect(filterCommands('zzz')).toEqual([])
  })

  it('ranks a title match above an alias-only match', () => {
    // "list" is in both list titles; ordering should stay predictable.
    const result = ids('list')
    expect(result).toEqual(['bulletList', 'orderedList'])
  })
})
