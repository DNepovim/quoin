import type { CollectionDef } from '@quoin/core'
import { createEditorStore } from '@quoin/react'
import { describe, expect, it } from 'vitest'
import { createItem, duplicateItem } from './itemActions'

const posts: CollectionDef = {
  type: 'multiple',
  label: 'Blog',
  slug: { from: 'title' },
  fields: {
    title: { type: 'text', label: 'Title', required: true },
    draft: { type: 'boolean', label: 'Draft', default: true },
  },
}

describe('itemActions', () => {
  it('createItem stages a new tracked doc seeded with defaults', () => {
    const store = createEditorStore()
    const key = createItem(store, 'posts', posts, 'untitled')
    expect(key).toBe('posts/untitled')
    expect(store.getState().isDirty(key)).toBe(true)
    expect(store.getState().getValue(key, 'draft')).toBe(true) // seeded default
    expect(store.getState().pendingKeys()).toContain('posts/untitled')
  })

  it('duplicateItem stages a copy of the source data', () => {
    const store = createEditorStore()
    const key = duplicateItem(store, 'posts', posts, 'hello-2', { title: 'Hello', draft: false })
    expect(key).toBe('posts/hello-2')
    expect(store.getState().getValue(key, 'title')).toBe('Hello')
    expect(store.getState().getValue(key, 'draft')).toBe(false)
    expect(store.getState().isDirty(key)).toBe(true)
  })
})
