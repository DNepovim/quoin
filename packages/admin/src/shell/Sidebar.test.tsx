import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Sidebar } from './Sidebar'

const items = [
  { id: 'pages', label: 'Pages', onSelect: vi.fn() },
  { id: 'posts', label: 'Posts', onSelect: vi.fn() },
]

describe('Sidebar', () => {
  it('renders nav items and fires onSelect', () => {
    render(<Sidebar collapsed={false} onToggleCollapse={() => {}} items={items} />)
    const nav = screen.getByRole('navigation')
    within(nav).getByText('Pages').click()
    expect(items[0]!.onSelect).toHaveBeenCalled()
  })

  it('shows the wordmark, abbreviated when collapsed', () => {
    const { rerender, container } = render(
      <Sidebar collapsed={false} onToggleCollapse={() => {}} items={items} />,
    )
    expect(container.querySelector('[data-quoin-brand]')).toHaveTextContent('Quoin')
    rerender(<Sidebar collapsed onToggleCollapse={() => {}} items={items} />)
    expect(container.querySelector('[data-quoin-brand]')).toHaveTextContent('Q')
  })

  it('reflects collapsed state and toggles', () => {
    const onToggle = vi.fn()
    const { rerender, container } = render(
      <Sidebar collapsed={false} onToggleCollapse={onToggle} items={items} />,
    )
    const aside = container.querySelector('aside') as HTMLElement
    expect(aside.getAttribute('data-collapsed')).toBe('false')

    fireEvent.click(screen.getByRole('button', { name: /collapse|expand/i }))
    expect(onToggle).toHaveBeenCalled()

    rerender(<Sidebar collapsed onToggleCollapse={onToggle} items={items} />)
    expect((container.querySelector('aside') as HTMLElement).getAttribute('data-collapsed')).toBe(
      'true',
    )
  })
})
