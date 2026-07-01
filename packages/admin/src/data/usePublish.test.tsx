import { createMemoryAdapter, defineConfig, parseDocument } from '@quoin/core'
import type { Adapter } from '@quoin/core'
import { createEditorStore } from '@quoin/react'
import type { EditorStore } from '@quoin/react'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { AdminStoreProvider } from '../store/AdminStoreContext'
import { AdapterProvider } from './AdapterContext'
import { usePublish } from './usePublish'

const config = defineConfig({
  collections: {
    home: {
      type: 'single',
      label: 'Home',
      fields: { title: { type: 'text', required: true } },
    },
  },
})

function wrapper(adapter: Adapter, store: EditorStore) {
  return ({ children }: { children: ReactNode }) => (
    <AdapterProvider adapter={adapter}>
      <AdminStoreProvider store={store}>{children}</AdminStoreProvider>
    </AdapterProvider>
  )
}

describe('usePublish', () => {
  it('commits the working set and clears pending on success', async () => {
    const adapter = createMemoryAdapter()
    const store = createEditorStore()
    store
      .getState()
      .open('home', { collection: 'home', data: { title: 'a' }, baseData: { title: 'a' } })
    store.getState().setValue('home', 'title', 'Published')

    const { result } = renderHook(() => usePublish(config), { wrapper: wrapper(adapter, store) })
    expect(result.current.pendingCount).toBe(1)

    await act(async () => {
      await result.current.publish()
    })

    await waitFor(() => expect(result.current.pendingCount).toBe(0))
    const raw = await adapter.read('content/home.json')
    expect(raw).not.toBeNull()
    expect(parseDocument(raw!, 'json')).toEqual({ title: 'Published' })
  })

  it('blocks publish when a pending document is invalid and does not commit', async () => {
    const adapter = createMemoryAdapter()
    const store = createEditorStore()
    store
      .getState()
      .open('home', { collection: 'home', data: { title: 'a' }, baseData: { title: 'a' } })
    store.getState().setValue('home', 'title', '') // required → invalid

    const { result } = renderHook(() => usePublish(config), { wrapper: wrapper(adapter, store) })
    await act(async () => {
      await result.current.publish()
    })

    expect(result.current.status).toBe('blocked')
    expect(result.current.invalid).toHaveLength(1)
    expect(await adapter.read('content/home.json')).toBeNull()
    expect(result.current.pendingCount).toBe(1)
  })

  it('discards all pending changes', () => {
    const store = createEditorStore()
    store
      .getState()
      .open('home', { collection: 'home', data: { title: 'a' }, baseData: { title: 'a' } })
    store.getState().setValue('home', 'title', 'b')

    const { result } = renderHook(() => usePublish(config), {
      wrapper: wrapper(createMemoryAdapter(), store),
    })
    act(() => {
      result.current.discardAll()
    })
    expect(result.current.pendingCount).toBe(0)
    expect(store.getState().getValue('home', 'title')).toBe('a')
  })
})
