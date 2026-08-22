import { describe, expect, it } from 'vitest'
import { RICHTEXT_COMMANDS } from './commands'
import { allowedCommands, allowedMarks, richtextSchema } from './extensions'

describe('richtextSchema — restriction', () => {
  it('keeps every mark and node by default', () => {
    const schema = richtextSchema()
    expect(schema.marks.bold).toBeDefined()
    expect(schema.marks.link).toBeDefined()
    expect(schema.nodes.heading).toBeDefined()
    expect(schema.nodes.bulletList).toBeDefined()
  })

  it('drops marks the field does not allow', () => {
    const schema = richtextSchema({ marks: ['bold', 'italic'] })
    expect(schema.marks.bold).toBeDefined()
    expect(schema.marks.italic).toBeDefined()
    expect(schema.marks.strike).toBeUndefined()
    expect(schema.marks.link).toBeUndefined()
  })

  it('drops nodes the field does not allow', () => {
    const schema = richtextSchema({ nodes: ['bulletList'] })
    expect(schema.nodes.bulletList).toBeDefined()
    expect(schema.nodes.heading).toBeUndefined()
    expect(schema.nodes.blockquote).toBeUndefined()
    expect(schema.nodes.codeBlock).toBeUndefined()
  })

  it('allows no marks at all', () => {
    // An empty array means "none", which is different from omitting the option.
    const schema = richtextSchema({ marks: [] })
    expect(schema.marks.bold).toBeUndefined()
    expect(schema.marks.italic).toBeUndefined()
  })

  it('always keeps paragraph and text, whatever is restricted', () => {
    const schema = richtextSchema({ marks: [], nodes: [] })
    expect(schema.nodes.paragraph).toBeDefined()
    expect(schema.nodes.text).toBeDefined()
    expect(schema.nodes.doc).toBeDefined()
  })

  it('holds only a single paragraph when inline', () => {
    // The document itself is constrained, so Enter has nothing to create and
    // pasted blocks have nowhere to land.
    const schema = richtextSchema({ inline: true })
    expect(schema.nodes.doc?.spec.content).toBe('paragraph')
  })

  it('holds many blocks when not inline', () => {
    expect(richtextSchema().nodes.doc?.spec.content).not.toBe('paragraph')
  })
})

describe('allowedMarks', () => {
  it('returns every mark by default', () => {
    expect(allowedMarks()).toEqual(['bold', 'italic', 'strike', 'code', 'link'])
  })

  it('returns only what the field allows, in the canonical order', () => {
    expect(allowedMarks({ marks: ['link', 'bold'] })).toEqual(['bold', 'link'])
  })

  it('returns nothing when the field allows nothing', () => {
    expect(allowedMarks({ marks: [] })).toEqual([])
  })
})

describe('allowedCommands', () => {
  it('offers every command by default', () => {
    expect(allowedCommands(RICHTEXT_COMMANDS)).toHaveLength(RICHTEXT_COMMANDS.length)
  })

  it('drops commands whose node the field does not allow', () => {
    const ids = allowedCommands(RICHTEXT_COMMANDS, { nodes: ['bulletList'] }).map((c) => c.id)
    expect(ids).toContain('bulletList')
    expect(ids).not.toContain('heading2')
    expect(ids).not.toContain('blockquote')
    expect(ids).not.toContain('image')
  })

  it('always keeps the plain-text command', () => {
    // Whatever is restricted, a block can always be turned back into a paragraph.
    const ids = allowedCommands(RICHTEXT_COMMANDS, { nodes: [] }).map((c) => c.id)
    expect(ids).toEqual(['paragraph'])
  })

  it('offers nothing but text when the field is inline', () => {
    // There is only ever one paragraph, so nothing can be inserted or converted.
    expect(allowedCommands(RICHTEXT_COMMANDS, { inline: true })).toEqual([])
  })
})
