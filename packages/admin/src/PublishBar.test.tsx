import { createMemoryAdapter, defineConfig } from '@quoin/core'
import type { Adapter } from '@quoin/core'
import { createEditorStore } from '@quoin/react'
import type { EditorStore } from '@quoin/react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AdapterProvider } from './data/AdapterContext'
import { PublishBar } from './PublishBar'
import { AdminStoreProvider } from './store/AdminStoreContext'

afterEach(cleanup)

const config = defineConfig({
  collections: {
    home: {
      type: 'single',
      label: 'Home',
      fields: { title: { type: 'text', required: true } },
    },
  },
})

function renderBar(adapter: Adapter, store: EditorStore) {
  render(
    <AdapterProvider adapter={adapter}>
      <AdminStoreProvider store={store}>
        <PublishBar config={config} />
      </AdminStoreProvider>
    </AdapterProvider>,
  )
}

function dirtyStore(title: string): EditorStore {
  const store = createEditorStore()
  store
    .getState()
    .open('home', { collection: 'home', data: { title: 'a' }, baseData: { title: 'a' } })
  store.getState().setValue('home', 'title', title)
  return store
}

describe('PublishBar', () => {
  it('shows the pending count and disables Publish when clean', () => {
    renderBar(createMemoryAdapter(), createEditorStore())
    expect(screen.getByText(/0 pending/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /publish/i })).toBeDisabled()
  })

  it('publishes the working set and resets the count', async () => {
    const adapter = createMemoryAdapter()
    renderBar(adapter, dirtyStore('Published'))
    expect(screen.getByText(/1 pending/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /publish/i }))
    await waitFor(() => expect(screen.getByText(/0 pending/i)).toBeInTheDocument())
    expect(await adapter.read('content/home.json')).not.toBeNull()
  })

  it('blocks publish and lists the offending document when invalid', async () => {
    const adapter = createMemoryAdapter()
    renderBar(adapter, dirtyStore('')) // required title empty
    fireEvent.click(screen.getByRole('button', { name: /publish/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/home/i)
    expect(await adapter.read('content/home.json')).toBeNull()
  })

  it('discards all pending changes', () => {
    renderBar(createMemoryAdapter(), dirtyStore('b'))
    fireEvent.click(screen.getByRole('button', { name: /discard all/i }))
    expect(screen.getByText(/0 pending/i)).toBeInTheDocument()
  })
})
