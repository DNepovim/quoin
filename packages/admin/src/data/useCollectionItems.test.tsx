import { createMemoryAdapter } from '@quoin/core'
import type { Adapter, CollectionDef } from '@quoin/core'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { AdapterProvider } from './AdapterContext'
import { useCollectionItems } from './useCollectionItems'

const posts: CollectionDef = {
  type: 'multiple',
  label: 'Blog',
  slug: { from: 'title' },
  fields: {},
}

function wrapper(adapter: Adapter) {
  return ({ children }: { children: ReactNode }) => (
    <AdapterProvider adapter={adapter}>{children}</AdapterProvider>
  )
}

describe('useCollectionItems', () => {
  it('lists, reads, and parses every item in the collection', async () => {
    const adapter = createMemoryAdapter({
      'content/posts/hello.json': JSON.stringify({ title: 'Hello' }),
      'content/posts/world.json': JSON.stringify({ title: 'World' }),
    })
    const { result } = renderHook(() => useCollectionItems('posts', posts), {
      wrapper: wrapper(adapter),
    })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    const state = result.current
    if (state.status !== 'ready') throw new Error('expected ready')
    const bySlug = Object.fromEntries(state.items.map((i) => [i.slug, i.data]))
    expect(bySlug).toEqual({ hello: { title: 'Hello' }, world: { title: 'World' } })
  })

  it('resolves to ready with an empty list when there are no files', async () => {
    const { result } = renderHook(() => useCollectionItems('posts', posts), {
      wrapper: wrapper(createMemoryAdapter()),
    })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    const state = result.current
    if (state.status !== 'ready') throw new Error('expected ready')
    expect(state.items).toEqual([])
  })
})
