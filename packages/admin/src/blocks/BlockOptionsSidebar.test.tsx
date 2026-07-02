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
    options: { align: { type: 'select', label: 'Align', options: ['left', 'center'] } },
  },
  plain: { name: 'plain', label: 'Plain' },
}

const blocks: BlockInstance[] = [
  { block: 'hero', id: 'a', options: { align: 'left' } },
  { block: 'plain', id: 'b' },
]

function setup(selectedIndex: number | null, onSelect = vi.fn()) {
  const store = createEditorStore()
  store.getState().open('home', {
    collection: 'home',
    data: { body: blocks },
    baseData: { body: blocks },
  })
  render(
    <AdminStoreProvider store={store}>
      <BlockOptionsSidebar
        blocks={blocks}
        configs={configs}
        docKey="home"
        blocksPath="body"
        selectedIndex={selectedIndex}
        onSelect={onSelect}
      />
    </AdminStoreProvider>,
  )
  return { store, onSelect }
}

describe('BlockOptionsSidebar', () => {
  it('lists blocks by their config label and selects on click', () => {
    const { onSelect } = setup(null)
    expect(screen.getByRole('button', { name: 'Hero' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Plain' }))
    expect(onSelect).toHaveBeenCalledWith(1)
  })

  it('prompts when nothing is selected', () => {
    setup(null)
    expect(screen.getByText(/select a block/i)).toBeInTheDocument()
  })

  it('renders the selected block’s option fields and edits write to the store', () => {
    const { store } = setup(0)
    const select = screen.getByLabelText('Align')
    expect(select).toHaveValue('left')
    fireEvent.change(select, { target: { value: 'center' } })
    expect(store.getState().getValue('home', 'body.0.options.align')).toBe('center')
  })

  it('notes when the selected block has no options', () => {
    setup(1)
    expect(screen.getByText(/no options/i)).toBeInTheDocument()
  })
})
