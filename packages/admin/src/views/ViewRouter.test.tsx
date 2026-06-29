import type { QuoinConfig } from '@quoin/core'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ViewRouter } from './ViewRouter'

const config: QuoinConfig = {
  collections: {
    home: { type: 'single', label: 'Home', fields: {} },
    posts: { type: 'multiple', label: 'Blog', slug: { from: 'title' }, fields: {} },
  },
}

function view(container: HTMLElement) {
  return container.querySelector('[data-view]')?.getAttribute('data-view')
}

describe('ViewRouter', () => {
  it('home route → home view', () => {
    const { container } = render(<ViewRouter config={config} route={{ kind: 'home' }} />)
    expect(view(container)).toBe('home')
  })

  it('single collection → single document view', () => {
    const { container } = render(
      <ViewRouter config={config} route={{ kind: 'collection', collection: 'home' }} />,
    )
    expect(view(container)).toBe('single')
  })

  it('multiple collection → list view', () => {
    const { container } = render(
      <ViewRouter config={config} route={{ kind: 'collection', collection: 'posts' }} />,
    )
    expect(view(container)).toBe('list')
  })

  it('item route → item view', () => {
    const { container } = render(
      <ViewRouter config={config} route={{ kind: 'item', collection: 'posts', slug: 'hello' }} />,
    )
    expect(view(container)).toBe('item')
  })

  it('unknown collection → not-found view', () => {
    const { container } = render(
      <ViewRouter config={config} route={{ kind: 'collection', collection: 'nope' }} />,
    )
    expect(view(container)).toBe('not-found')
  })
})
