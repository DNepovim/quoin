import { describe, expect, it } from 'vitest'
import type { CollectionDef } from './collections/types'
import { validateDocument } from './validate'

const posts: CollectionDef = {
  type: 'multiple',
  label: 'Blog',
  slug: { from: 'title' },
  fields: {
    title: { type: 'text', required: true },
    views: { type: 'number' },
  },
}

describe('validateDocument', () => {
  it('passes a valid document', () => {
    const result = validateDocument(posts, { title: 'Hello', views: 3 })
    expect(result.ok).toBe(true)
  })

  it('reports the offending field path on failure', () => {
    const result = validateDocument(posts, { views: 'nope' })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      const paths = result.errors.map((e) => e.path)
      expect(paths).toContain('title') // required, missing
      expect(paths).toContain('views') // wrong type
    }
  })
})
