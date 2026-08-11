// packages/admin/src/blocks/BlockOptionsSidebar.test.tsx
import type { BlockConfig } from '@quoin/core'
import { createEditorStore } from '@quoin/react'
import type { BlockInstance } from '@quoin/react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdminStoreProvider } from '../store/AdminStoreContext'
import { BlockOptionsSidebar } from './BlockOptionsSidebar'

afterEach(cleanup)

const configs: Record<string, BlockConfig> = {
  hero: {
    name: 'hero',
    label: 'Hero',
    icon: 'Layout',
    options: { align: { type: 'select', label: 'Align', options: ['left', 'center'] } },
  },
  plain: { name: 'plain', label: 'Plain' },
}

const blocks: BlockInstance[] = [
  { block: 'hero', id: 'a', options: { align: 'left' } },
  { block: 'plain', id: 'b' },
]

function setup(selectedIndex: number | null, collapsed = false) {
  const onSelect = vi.fn()
  const onToggleCollapse = vi.fn()
  const store = createEditorStore()
  store.getState().open('home', {
    collection: 'home',
    data: { body: blocks },
    baseData: { body: blocks },
  })
  const { container } = render(
    <AdminStoreProvider store={store}>
      <BlockOptionsSidebar
        blocks={blocks}
        configs={configs}
        docKey="home"
        blocksPath="body"
        selectedIndex={selectedIndex}
        onSelect={onSelect}
        collapsed={collapsed}
        onToggleCollapse={onToggleCollapse}
      />
    </AdminStoreProvider>,
  )
  return { store, onSelect, onToggleCollapse, container }
}

describe('BlockOptionsSidebar', () => {
  it('lists blocks by their config label and selects on click', () => {
    const { onSelect } = setup(null)
    expect(screen.getByRole('button', { name: /Hero/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Plain/ }))
    expect(onSelect).toHaveBeenCalledWith(1)
  })

  it('lists blocks and nothing else when none is selected', () => {
    const { container } = setup(null)
    expect(container.querySelectorAll('li')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: /Hero/ })).toHaveAttribute('aria-expanded', 'false')
  })

  it('shows a type icon per row, falling back to the neutral default', () => {
    const { container } = setup(null)
    const [hero, plain] = [...container.querySelectorAll('li')].map((li) =>
      li.querySelector('[data-quoin-icon] svg'),
    )
    expect(hero).toBeInTheDocument()
    expect(plain).toBeInTheDocument()
    // hero names "Layout"; plain names nothing and gets the default — different glyphs
    expect(hero!.innerHTML).not.toBe(plain!.innerHTML)
  })
})

describe('BlockOptionsSidebar — accordion', () => {
  it('renders the selected block’s options under its own row, and edits write to the store', () => {
    const { store } = setup(0)
    const row = screen.getByRole('button', { name: /Hero/ })
    expect(row).toHaveAttribute('aria-expanded', 'true')
    // the fields live inside the selected row's <li>, not at the foot of the list
    const select = screen.getByLabelText('Align')
    expect(row.closest('li')).toContainElement(select)
    fireEvent.change(select, { target: { value: 'center' } })
    expect(store.getState().getValue('home', 'body.0.options.align')).toBe('center')
  })

  it('collapses an open row by deselecting it', () => {
    const { onSelect } = setup(0)
    fireEvent.click(screen.getByRole('button', { name: /Hero/ }))
    expect(onSelect).toHaveBeenCalledWith(null)
  })

  it('keeps unselected rows closed', () => {
    setup(0)
    expect(screen.getByRole('button', { name: /Plain/ })).toHaveAttribute('aria-expanded', 'false')
  })

  it('notes when the selected block has no options', () => {
    setup(1)
    expect(screen.getByText(/no options/i)).toBeInTheDocument()
  })
})

describe('BlockOptionsSidebar — collapsing', () => {
  it('toggles from the panel button', () => {
    const { onToggleCollapse } = setup(null)
    fireEvent.click(screen.getByRole('button', { name: /collapse block list/i }))
    expect(onToggleCollapse).toHaveBeenCalled()
  })

  it('shows only the icon when collapsed, keeping the label accessible', () => {
    setup(0, true)
    const row = screen.getByRole('button', { name: 'Hero' })
    expect(row.querySelector('svg')).toBeInTheDocument()
    expect(row).not.toHaveTextContent('Hero')
    // the options are hidden too
    expect(screen.queryByLabelText('Align')).not.toBeInTheDocument()
  })
})
