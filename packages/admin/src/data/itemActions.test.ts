import type { CollectionDef } from '@quoin/core'
import type { DocState } from '@quoin/react'
import { createEditorStore } from '@quoin/react'
import { describe, expect, it } from 'vitest'
import { createItem, deleteItem, docStateKey, duplicateItem } from './itemActions'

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

describe('docStateKey', () => {
  it('keys items by collection/slug and singles by collection', () => {
    expect(
      docStateKey({ collection: 'posts', slug: 'a', data: {}, baseData: {} } as DocState),
    ).toBe('posts/a')
    expect(docStateKey({ collection: 'home', data: {}, baseData: {} } as DocState)).toBe('home')
  })
})

describe('deleteItem', () => {
  it('stages a deletion (pending + tracked)', () => {
    const store = createEditorStore()
    const key = deleteItem(store, 'posts', 'hello')
    expect(key).toBe('posts/hello')
    expect(store.getState().deletedKeys).toContain('posts/hello')
    expect(store.getState().pendingKeys()).toContain('posts/hello')
  })

  it('does not clobber an already-open doc', () => {
    const store = createEditorStore()
    store.getState().open('posts/hello', {
      collection: 'posts',
      slug: 'hello',
      data: { title: 'Edited' },
      baseData: { title: 'Hi' },
    })
    deleteItem(store, 'posts', 'hello')
    expect(store.getState().getValue('posts/hello', 'title')).toBe('Edited')
    expect(store.getState().deletedKeys).toContain('posts/hello')
  })
})
