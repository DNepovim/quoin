import { describe, expect, it } from 'vitest'
import { createEditorStore } from './editor'

const doc = () => ({ collection: 'home', data: { title: 'A' }, baseData: { title: 'A' } })

describe('editor store — working set', () => {
  it('opens a document and reads/writes values', () => {
    const s = createEditorStore().getState()
    s.open('home', doc())
    expect(s.getValue('home', 'title')).toBe('A')
    s.setValue('home', 'title', 'B')
    expect(s.getValue('home', 'title')).toBe('B')
  })

  it('tracks dirty + pending across documents', () => {
    const store = createEditorStore()
    const s = () => store.getState()
    s().open('home', doc())
    s().open('about', { collection: 'about', data: { x: 1 }, baseData: { x: 1 } })
    expect(s().pendingKeys()).toEqual([])
    s().setValue('about', 'x', 2)
    expect(s().pendingKeys()).toEqual(['about'])
    expect(s().isDirty('home')).toBe(false)
  })

  it('discard reverts to base data', () => {
    const store = createEditorStore()
    store.getState().open('home', doc())
    store.getState().setValue('home', 'title', 'B')
    store.getState().discard('home')
    expect(store.getState().getValue('home', 'title')).toBe('A')
    expect(store.getState().isDirty('home')).toBe(false)
  })
})

describe('editor store — undo/redo', () => {
  it('undoes and redoes value changes', () => {
    const store = createEditorStore()
    const s = () => store.getState()
    s().open('home', doc())
    s().setValue('home', 'title', 'B')
    s().setValue('home', 'title', 'C')
    expect(s().getValue('home', 'title')).toBe('C')
    s().undo()
    expect(s().getValue('home', 'title')).toBe('B')
    s().undo()
    expect(s().getValue('home', 'title')).toBe('A')
    expect(s().canUndo()).toBe(false)
    s().redo()
    expect(s().getValue('home', 'title')).toBe('B')
  })

  it('a new edit truncates the redo tail', () => {
    const store = createEditorStore()
    const s = () => store.getState()
    s().open('home', doc())
    s().setValue('home', 'title', 'B')
    s().undo()
    s().setValue('home', 'title', 'Z')
    expect(s().canRedo()).toBe(false)
    expect(s().getValue('home', 'title')).toBe('Z')
  })
})

describe('editor store — field registry', () => {
  it('registers and lists fields per block, de-duped by name', () => {
    const s = createEditorStore().getState()
    s.registerField('b1', { name: 'title', type: 'text' })
    s.registerField('b1', { name: 'title', type: 'text' }) // duplicate
    s.registerField('b1', { name: 'body', type: 'richtext' })
    expect(s.getFields('b1').map((f) => f.name)).toEqual(['title', 'body'])
    s.unregisterField('b1', 'title')
    expect(s.getFields('b1').map((f) => f.name)).toEqual(['body'])
  })
})

describe('markCommitted', () => {
  it('snapshots data into baseData so the document is no longer dirty', () => {
    const store = createEditorStore()
    store.getState().open('home', {
      collection: 'home',
      data: { title: 'a' },
      baseData: { title: 'a' },
    })
    store.getState().setValue('home', 'title', 'b')
    expect(store.getState().isDirty('home')).toBe(true)

    store.getState().markCommitted(['home'])

    expect(store.getState().isDirty('home')).toBe(false)
    expect(store.getState().getValue('home', 'title')).toBe('b')
  })

  it('ignores unknown keys', () => {
    const store = createEditorStore()
    expect(() => store.getState().markCommitted(['nope'])).not.toThrow()
  })
})

describe('createDoc / new-item tracking', () => {
  it('marks a newly created (empty) doc as dirty and pending', () => {
    const store = createEditorStore()
    store.getState().createDoc('posts/untitled', {
      collection: 'posts',
      slug: 'untitled',
      data: {},
      baseData: {},
    })
    expect(store.getState().isDirty('posts/untitled')).toBe(true)
    expect(store.getState().pendingKeys()).toContain('posts/untitled')
  })

  it('discard removes a new doc entirely', () => {
    const store = createEditorStore()
    store
      .getState()
      .createDoc('posts/x', { collection: 'posts', slug: 'x', data: {}, baseData: {} })
    store.getState().discard('posts/x')
    expect(store.getState().pendingKeys()).not.toContain('posts/x')
    expect(store.getState().getValue('posts/x', 'title')).toBeUndefined()
  })

  it('markCommitted clears the new flag (doc stays, no longer dirty)', () => {
    const store = createEditorStore()
    store.getState().createDoc('posts/x', {
      collection: 'posts',
      slug: 'x',
      data: { title: 'Hi' },
      baseData: {},
    })
    store.getState().markCommitted(['posts/x'])
    expect(store.getState().isDirty('posts/x')).toBe(false)
    expect(store.getState().getValue('posts/x', 'title')).toBe('Hi')
  })
})

describe('markDeleted / deletion tracking', () => {
  function opened() {
    const store = createEditorStore()
    store.getState().open('posts/hello', {
      collection: 'posts',
      slug: 'hello',
      data: { title: 'Hello' },
      baseData: { title: 'Hello' },
    })
    return store
  }

  it('a deleted doc is dirty and pending', () => {
    const store = opened()
    store.getState().markDeleted('posts/hello')
    expect(store.getState().isDirty('posts/hello')).toBe(true)
    expect(store.getState().pendingKeys()).toContain('posts/hello')
    expect(store.getState().deletedKeys).toEqual(['posts/hello'])
  })

  it('discard un-stages a deletion (removes the doc + flag)', () => {
    const store = opened()
    store.getState().markDeleted('posts/hello')
    store.getState().discard('posts/hello')
    expect(store.getState().pendingKeys()).not.toContain('posts/hello')
    expect(store.getState().deletedKeys).toEqual([])
    expect(store.getState().documents['posts/hello']).toBeUndefined()
  })

  it('markCommitted removes a deleted doc from the store', () => {
    const store = opened()
    store.getState().markDeleted('posts/hello')
    store.getState().markCommitted(['posts/hello'])
    expect(store.getState().documents['posts/hello']).toBeUndefined()
    expect(store.getState().deletedKeys).toEqual([])
    expect(store.getState().pendingKeys()).not.toContain('posts/hello')
  })
})
