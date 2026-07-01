import { createMemoryAdapter } from '@quoin/core'
import type { CollectionDef } from '@quoin/core'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdapterProvider } from '../data/AdapterContext'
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
  render(
    <AdapterProvider adapter={adapter}>
      <ListView collection="posts" def={posts} onOpenItem={onOpenItem} />
    </AdapterProvider>,
  )
  return { onOpenItem }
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
})
