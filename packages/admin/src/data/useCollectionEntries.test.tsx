// packages/admin/src/data/useCollectionEntries.test.tsx
import { createMemoryAdapter } from '@quoin/core'
import type { Adapter, CollectionDef } from '@quoin/core'
import { createEditorStore } from '@quoin/react'
import type { EditorStore } from '@quoin/react'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { AdminStoreProvider } from '../store/AdminStoreContext'
import { AdapterProvider } from './AdapterContext'
import { useCollectionEntries } from './useCollectionEntries'

const posts: CollectionDef = {
  type: 'multiple',
  label: 'Blog',
  slug: { from: 'title' },
  fields: {},
}

function wrapper(adapter: Adapter, store: EditorStore) {
  return ({ children }: { children: ReactNode }) => (
    <AdapterProvider adapter={adapter}>
      <AdminStoreProvider store={store}>{children}</AdminStoreProvider>
    </AdapterProvider>
  )
}

describe('useCollectionEntries', () => {
  it('merges adapter items with pending-new store docs', async () => {
    const adapter = createMemoryAdapter({
      'content/posts/hello.json': JSON.stringify({ title: 'Hello' }),
    })
    const store = createEditorStore()
    store.getState().createDoc('posts/draft-1', {
      collection: 'posts',
      slug: 'draft-1',
      data: { title: 'Draft One' },
      baseData: {},
    })

    const { result } = renderHook(() => useCollectionEntries('posts', posts), {
      wrapper: wrapper(adapter, store),
    })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    const state = result.current
    if (state.status !== 'ready') throw new Error('expected ready')

    const bySlug = Object.fromEntries(state.entries.map((e) => [e.slug, e]))
    expect(bySlug.hello).toMatchObject({ pending: false, deleted: false })
    expect(bySlug['draft-1']).toMatchObject({
      pending: true,
      deleted: false,
      data: { title: 'Draft One' },
    })
  })

  it('reactively shows deleted: true when an already-pending row is marked deleted', async () => {
    const adapter = createMemoryAdapter({
      'content/posts/hello.json': JSON.stringify({ title: 'Hello' }),
    })
    const store = createEditorStore()
    // open and make dirty (pending from edit)
    store.getState().open('posts/hello', {
      collection: 'posts',
      slug: 'hello',
      data: { title: 'Hello' },
      baseData: { title: 'Hello' },
    })
    store.getState().setValue('posts/hello', 'title', 'Hello Edited')

    const { result } = renderHook(() => useCollectionEntries('posts', posts), {
      wrapper: wrapper(adapter, store),
    })
    await waitFor(() => expect(result.current.status).toBe('ready'))

    // confirm it is pending but not deleted yet
    {
      const state = result.current
      if (state.status !== 'ready') throw new Error('expected ready')
      const hello = state.entries.find((e) => e.slug === 'hello')
      expect(hello).toMatchObject({ pending: true, deleted: false })
    }

    // now mark deleted — hook must re-render and expose deleted: true
    act(() => {
      store.getState().markDeleted('posts/hello')
    })

    await waitFor(() => {
      const state = result.current
      if (state.status !== 'ready') throw new Error('expected ready')
      const hello = state.entries.find((e) => e.slug === 'hello')
      expect(hello).toMatchObject({ deleted: true })
    })
  })

  it('marks a staged deletion without losing the adapter data', async () => {
    const adapter = createMemoryAdapter({
      'content/posts/hello.json': JSON.stringify({ title: 'Hello' }),
    })
    const store = createEditorStore()
    store.getState().open('posts/hello', {
      collection: 'posts',
      slug: 'hello',
      data: {},
      baseData: {},
    })
    store.getState().markDeleted('posts/hello')

    const { result } = renderHook(() => useCollectionEntries('posts', posts), {
      wrapper: wrapper(adapter, store),
    })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    const state = result.current
    if (state.status !== 'ready') throw new Error('expected ready')
    const hello = state.entries.find((e) => e.slug === 'hello')
    expect(hello).toMatchObject({ deleted: true, data: { title: 'Hello' } })
  })
})
