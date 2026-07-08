import { createMemoryAdapter } from '@quoin/core'
import type { Adapter, CollectionDef } from '@quoin/core'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdapterProvider } from '../data/AdapterContext'
import { AdminStoreProvider } from '../store/AdminStoreContext'
import { ListView } from './ListView'

afterEach(cleanup)

const posts: CollectionDef = {
  type: 'multiple',
  label: 'Blog',
  slug: { from: 'title' },
  list: { columns: ['title'] },
  fields: { title: { type: 'text', label: 'Title' } },
}

function renderList(adapter: ReturnType<typeof createMemoryAdapter>, onOpenItem = vi.fn()) {
  const result = render(
    <AdapterProvider adapter={adapter}>
      <AdminStoreProvider>
        <ListView collection="posts" def={posts} onOpenItem={onOpenItem} />
      </AdminStoreProvider>
    </AdapterProvider>,
  )
  return { ...result, onOpenItem }
}

describe('ListView', () => {
  it('renders a row per item with the configured columns', async () => {
    const adapter = createMemoryAdapter({
      'content/posts/hello.json': JSON.stringify({ title: 'Hello' }),
    })
    renderList(adapter)
    expect(await screen.findByText('Hello')).toBeInTheDocument()
    // Column header uses the field label
    expect(screen.getByRole('columnheader', { name: 'Title' })).toBeInTheDocument()
  })

  it('calls onOpenItem when a row is clicked', async () => {
    const adapter = createMemoryAdapter({
      'content/posts/hello.json': JSON.stringify({ title: 'Hello' }),
    })
    const { onOpenItem } = renderList(adapter)
    const row = await screen.findByText('Hello')
    fireEvent.click(row.closest('[data-item]')!)
    expect(onOpenItem).toHaveBeenCalledWith('posts', 'hello')
  })

  it('renders an empty state when the collection has no items', async () => {
    renderList(createMemoryAdapter())
    expect(await screen.findByText(/no items/i)).toBeInTheDocument()
  })

  it('creates a new item and opens it', async () => {
    const adapter = createMemoryAdapter()
    const onOpenItem = vi.fn()
    renderList(adapter, onOpenItem)
    fireEvent.click(await screen.findByRole('button', { name: /new blog/i }))
    expect(onOpenItem).toHaveBeenCalledWith('posts', 'untitled')
  })

  it('shows a staged item as pending in the list', async () => {
    const adapter = createMemoryAdapter()
    const { container } = renderList(adapter)
    fireEvent.click(await screen.findByRole('button', { name: /new blog/i }))
    await waitFor(() =>
      expect(container.querySelector('[data-item="untitled"][data-pending]')).toBeInTheDocument(),
    )
  })

  it('duplicates a row', async () => {
    const adapter = createMemoryAdapter({
      'content/posts/hello.json': JSON.stringify({ title: 'Hello' }),
    })
    const onOpenItem = vi.fn()
    const { container } = renderList(adapter, onOpenItem)
    await screen.findByText('Hello')
    fireEvent.click(
      within(container.querySelector('[data-item="hello"]')!).getByRole('button', {
        name: /duplicate/i,
      }),
    )
    expect(onOpenItem).toHaveBeenCalledWith('posts', 'hello-copy')
  })

  it('disables New while the collection is loading', () => {
    const pending: Adapter = {
      list: () => new Promise(() => {}),
      read: () => Promise.resolve(null),
      commit: () => Promise.resolve({ commit: 'x' }),
    }
    renderList(pending)
    expect(screen.getByRole('button', { name: /new blog/i })).toBeDisabled()
  })

  it('stages a deletion and marks the row', async () => {
    const adapter = createMemoryAdapter({
      'content/posts/hello.json': JSON.stringify({ title: 'Hello' }),
    })
    const { container } = renderList(adapter)
    await screen.findByText('Hello')
    fireEvent.click(
      within(container.querySelector('[data-item="hello"]')!).getByRole('button', {
        name: /^delete$/i,
      }),
    )
    await waitFor(() =>
      expect(
        container.querySelector('[data-item="hello"][data-pending-delete]'),
      ).toBeInTheDocument(),
    )
  })

  it('undoes a staged deletion', async () => {
    const adapter = createMemoryAdapter({
      'content/posts/hello.json': JSON.stringify({ title: 'Hello' }),
    })
    const { container } = renderList(adapter)
    await screen.findByText('Hello')
    const row = () => container.querySelector('[data-item="hello"]') as HTMLElement
    fireEvent.click(within(row()).getByRole('button', { name: /^delete$/i }))
    await waitFor(() =>
      expect(within(row()).getByRole('button', { name: /undo/i })).toBeInTheDocument(),
    )
    fireEvent.click(within(row()).getByRole('button', { name: /undo/i }))
    await waitFor(() =>
      expect(
        container.querySelector('[data-item="hello"][data-pending-delete]'),
      ).not.toBeInTheDocument(),
    )
  })
})
