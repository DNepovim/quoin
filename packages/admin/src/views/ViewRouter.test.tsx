import type { QuoinConfig } from '@quoin/core'
import { createMemoryAdapter } from '@quoin/core'
import { createEditorStore } from '@quoin/react'
import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { AdapterProvider } from '../data/AdapterContext'
import { AdminStoreProvider } from '../store/AdminStoreContext'
import { ViewRouter } from './ViewRouter'

const config: QuoinConfig = {
  collections: {
    home: { type: 'single', label: 'Home', fields: { title: { type: 'text', label: 'Title' } } },
    posts: { type: 'multiple', label: 'Blog', slug: { from: 'title' }, fields: {} },
  },
}

function renderRouted(ui: ReactNode) {
  return render(
    <AdapterProvider adapter={createMemoryAdapter()}>
      <AdminStoreProvider store={createEditorStore()}>{ui}</AdminStoreProvider>
    </AdapterProvider>,
  )
}

function view(container: HTMLElement) {
  return container.querySelector('[data-view]')?.getAttribute('data-view')
}

describe('ViewRouter', () => {
  it('home route → home view', () => {
    const { container } = renderRouted(<ViewRouter config={config} route={{ kind: 'home' }} />)
    expect(view(container)).toBe('home')
  })

  it('single collection → single document view', () => {
    const { container } = renderRouted(
      <ViewRouter config={config} route={{ kind: 'collection', collection: 'home' }} />,
    )
    expect(view(container)).toBe('single')
  })

  it('multiple collection → list view', () => {
    const { container } = renderRouted(
      <ViewRouter config={config} route={{ kind: 'collection', collection: 'posts' }} />,
    )
    expect(view(container)).toBe('list')
  })

  it('item route → item view', () => {
    const { container } = renderRouted(
      <ViewRouter config={config} route={{ kind: 'item', collection: 'posts', slug: 'hello' }} />,
    )
    expect(view(container)).toBe('item')
  })

  it('unknown collection → not-found view', () => {
    const { container } = renderRouted(
      <ViewRouter config={config} route={{ kind: 'collection', collection: 'nope' }} />,
    )
    expect(view(container)).toBe('not-found')
  })

  it('renders a document form for a single collection', async () => {
    const { container } = renderRouted(
      <ViewRouter config={config} route={{ kind: 'collection', collection: 'home' }} />,
    )
    expect(container.querySelector('[data-view="single"]')).toBeInTheDocument()
    expect(await screen.findByLabelText('Title')).toBeInTheDocument()
  })
})
