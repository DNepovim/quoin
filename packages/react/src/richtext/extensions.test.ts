import { describe, expect, it } from 'vitest'
import { richtextExtensions, richtextSchema } from './extensions'

describe('richtextSchema', () => {
  it('has every node the Markdown schema is bounded to', () => {
    const schema = richtextSchema()
    for (const name of [
      'doc',
      'text',
      'paragraph',
      'heading',
      'bulletList',
      'orderedList',
      'listItem',
      'blockquote',
      'codeBlock',
      'horizontalRule',
      'hardBreak',
      'image',
    ]) {
      expect(schema.nodes[name], `missing node: ${name}`).toBeDefined()
    }
  })

  it('has every mark the Markdown schema is bounded to', () => {
    const schema = richtextSchema()
    for (const name of ['bold', 'italic', 'strike', 'code', 'link']) {
      expect(schema.marks[name], `missing mark: ${name}`).toBeDefined()
    }
  })

  it('has no underline mark', () => {
    // Spec D3. Underline has no Markdown representation, so reintroducing it
    // produces content the serialiser silently drops on save. Failing loudly
    // here is the point of this test.
    expect(richtextSchema().marks.underline).toBeUndefined()
  })
})

describe('richtextExtensions', () => {
  it('disables ProseMirror history so the store owns undo', () => {
    // Spec D7/§9. Two history stacks diverge without ever erroring, so this is
    // configuration that has to be asserted rather than eyeballed.
    const starterKit = richtextExtensions().find((e) => e.name === 'starterKit')
    expect(starterKit?.options.history).toBe(false)
  })

  it('defaults headings to the two levels the toolbar exposes', () => {
    const starterKit = richtextExtensions().find((e) => e.name === 'starterKit')
    expect(starterKit?.options.heading.levels).toEqual([2, 3])
  })

  it('allows the heading levels to be overridden', () => {
    const starterKit = richtextExtensions({ headingLevels: [1, 2] }).find(
      (e) => e.name === 'starterKit',
    )
    expect(starterKit?.options.heading.levels).toEqual([1, 2])
  })

  it('passes the resolved placeholder to the editor', () => {
    const placeholder = richtextExtensions({ placeholder: 'Describe the feature' }).find(
      (e) => e.name === 'placeholder',
    )
    expect(placeholder?.options.placeholder).toBe('Describe the feature')
  })

  it('configures links not to open on click inside the editor', () => {
    const link = richtextExtensions().find((e) => e.name === 'link')
    expect(link?.options.openOnClick).toBe(false)
  })

  it('wraps a selection when a URL is pasted over it', () => {
    const link = richtextExtensions().find((e) => e.name === 'link')
    expect(link?.options.linkOnPaste).toBe(true)
  })

  it('validates hrefs in the extension, not just the link input', () => {
    // So pasted and migrated content goes through the same allowlist.
    const link = richtextExtensions().find((e) => e.name === 'link')
    const validate = link?.options.validate as ((href: string) => boolean) | undefined
    expect(validate?.('https://example.com')).toBe(true)
    expect(validate?.('javascript:alert(1)')).toBe(false)
  })
})
