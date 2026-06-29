import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AppShell } from './AppShell'

const items = [{ id: 'pages', label: 'Pages', onSelect: () => {} }]

describe('AppShell', () => {
  it('renders the sidebar, children, and offsets main by the expanded width by default', () => {
    const { container } = render(
      <AppShell items={items}>
        <p data-testid="content">hello</p>
      </AppShell>,
    )
    expect(screen.getByTestId('content')).toBeInTheDocument()
    const main = container.querySelector('main') as HTMLElement
    expect(main.style.marginLeft).toBe('12em') // expanded by default
    expect(container.querySelector('aside')?.getAttribute('data-collapsed')).toBe('false')
  })

  it('collapsing the sidebar reduces the main offset', () => {
    const { container } = render(<AppShell items={items}>x</AppShell>)
    fireEvent.click(screen.getByRole('button', { name: /collapse sidebar/i }))
    const main = container.querySelector('main') as HTMLElement
    expect(main.style.marginLeft).toBe('3.8em')
    expect(container.querySelector('aside')?.getAttribute('data-collapsed')).toBe('true')
  })
})
