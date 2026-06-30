import type { QuoinConfig } from '@quoin/core'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AdminApp } from './AdminApp'

const config: QuoinConfig = {
  collections: {
    home: { type: 'single', label: 'Home', fields: { title: { type: 'text', label: 'Title' } } },
    posts: { type: 'multiple', label: 'Blog', slug: { from: 'title' }, fields: {} },
  },
}

function currentView(container: HTMLElement) {
  return container.querySelector('[data-view]')?.getAttribute('data-view')
}

describe('AdminApp', () => {
  it('renders nav from config and starts on the home view', () => {
    const { container } = render(<AdminApp config={config} />)
    const nav = screen.getByRole('navigation')
    expect(within(nav).getByText('Home')).toBeInTheDocument()
    expect(within(nav).getByText('Blog')).toBeInTheDocument()
    expect(currentView(container)).toBe('home')
  })

  // fireEvent (not native .click()): React 19 + jsdom doesn't flush state updates from a raw native click.
  it('clicking a multiple collection routes to its list view', () => {
    const { container } = render(<AdminApp config={config} />)
    fireEvent.click(within(screen.getByRole('navigation')).getByText('Blog'))
    expect(currentView(container)).toBe('list')
  })

  it('clicking a single collection routes to its document view', () => {
    const { container } = render(<AdminApp config={config} />)
    fireEvent.click(within(screen.getByRole('navigation')).getByText('Home'))
    expect(currentView(container)).toBe('single')
  })

  it('renders the document form when a single collection is selected', () => {
    const { container } = render(<AdminApp config={config} />)
    fireEvent.click(within(screen.getByRole('navigation')).getByText('Home'))
    expect(container.querySelector('[data-document-form="home"]')).toBeInTheDocument()
    expect(screen.getByLabelText('Title')).toBeInTheDocument()
  })
})
