import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createEditorStore } from '../store/editor'
import type { BlockProps } from '../types'
import { BlockCanvas } from './BlockCanvas'
import type { BlockInstance, BlockRegistry } from './types'

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function Stub(_: BlockProps) {
  return <div>stub</div>
}
const registry: BlockRegistry = { x: Stub, y: Stub }
const b = (id: string): BlockInstance => ({ block: 'x', id })

/** Mirrors how the admin drives the canvas: selection lives in the host. */
function Harness({ store }: { store: ReturnType<typeof createEditorStore> }) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  return (
    <BlockCanvas
      store={store}
      docKey="home"
      mode="edit"
      registry={registry}
      blocksPath="body"
      makeBlock={(name) => ({ block: name, id: `NEW-${name}` })}
      blockTypes={[
        { name: 'x', label: 'Ex', icon: 'Layout' },
        { name: 'y', label: 'Why' },
      ]}
      selectedIndex={selectedIndex}
      onSelect={setSelectedIndex}
    />
  )
}

function setup(initial: BlockInstance[] = [b('a'), b('b'), b('c')]) {
  const store = createEditorStore()
  store.getState().open('home', {
    collection: 'home',
    data: { body: initial },
    baseData: { body: initial },
  })
  render(<Harness store={store} />)
  const order = () =>
    (store.getState().getValue('home', 'body') as BlockInstance[]).map((x) => x.id)
  /** Clicking a block's content selects it, which is what reveals its controls. */
  const select = (id: string) => {
    const row = screen.getByTestId(`block-${id}`)
    fireEvent.click(within(row).getByText('stub'))
    return within(row)
  }
  return { store, order, select }
}

const ids = ['a', 'b', 'c']

afterEach(cleanup)

describe('BlockCanvas controls', () => {
  it('renders one block per instance', () => {
    setup()
    for (const id of ids) expect(screen.getByTestId(`block-${id}`)).toBeInTheDocument()
  })

  it('shows controls only for the selected block', () => {
    const { select } = setup()
    // nothing selected yet — no block exposes controls
    expect(screen.queryByRole('group', { name: /controls/i })).not.toBeInTheDocument()
    select('b')
    const groups = screen.getAllByRole('group', { name: /controls/i })
    expect(groups).toHaveLength(1)
    expect(within(screen.getByTestId('block-b')).getByRole('group')).toBe(groups[0])
  })

  it('move-down reorders via the store and keeps the moved block selected', () => {
    const { order, select } = setup()
    fireEvent.click(select('a').getByRole('button', { name: /move down/i }))
    expect(order()).toEqual(['b', 'a', 'c'])
    expect(within(screen.getByTestId('block-a')).getByRole('group')).toBeInTheDocument()
  })

  it('move-up reorders via the store', () => {
    const { order, select } = setup()
    fireEvent.click(select('c').getByRole('button', { name: /move up/i }))
    expect(order()).toEqual(['a', 'c', 'b'])
  })

  it('remove deletes the block and clears the selection', () => {
    const { order, select } = setup()
    fireEvent.click(select('b').getByRole('button', { name: /remove/i }))
    expect(order()).toEqual(['a', 'c'])
    expect(screen.queryByRole('group', { name: /controls/i })).not.toBeInTheDocument()
  })
})

describe('BlockCanvas insert controls', () => {
  it('offers the edge controls only on the selected block', () => {
    const { select } = setup()
    expect(screen.queryByRole('button', { name: /add block/i })).not.toBeInTheDocument()
    select('b')
    expect(screen.getAllByRole('button', { name: /add block (above|below)/i })).toHaveLength(2)
  })

  it('inserts the type picked from the "add below" menu and selects it', () => {
    const { order, select } = setup()
    fireEvent.click(select('a').getByRole('button', { name: /add block below/i }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Why' }))
    expect(order()).toEqual(['a', 'NEW-y', 'b', 'c'])
    expect(within(screen.getByTestId('block-NEW-y')).getByRole('group')).toBeInTheDocument()
  })

  it('inserts above the selected block', () => {
    const { order, select } = setup()
    fireEvent.click(select('b').getByRole('button', { name: /add block above/i }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Ex' }))
    expect(order()).toEqual(['a', 'NEW-x', 'b', 'c'])
  })

  it('closes the menu without inserting when dismissed', () => {
    const { order, select } = setup()
    const trigger = select('a').getByRole('button', { name: /add block below/i })
    fireEvent.click(trigger)
    expect(screen.getByRole('menu')).toBeInTheDocument()
    fireEvent.click(trigger)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(order()).toEqual(['a', 'b', 'c'])
  })

  it('falls back to a standalone add control when the canvas is empty', () => {
    const { order } = setup([])
    fireEvent.click(screen.getByRole('button', { name: /Add block/ }))
    fireEvent.click(screen.getByRole('menuitem', { name: /Ex/ }))
    expect(order()).toEqual(['NEW-x'])
  })

  it('reports which side it opened on, so collision flipping is observable', () => {
    const { select } = setup()
    fireEvent.click(select('a').getByRole('button', { name: /add block below/i }))
    // the popover prefers "bottom"; flipping to "top" when the frame has no room
    // below is Radix's collision handling, which jsdom cannot exercise (no layout)
    expect(screen.getByRole('menu')).toHaveAttribute('data-side', 'bottom')
  })

  it('shows a type icon before each name, falling back to the neutral default', () => {
    const { select } = setup()
    fireEvent.click(select('a').getByRole('button', { name: /add block below/i }))
    const named = screen.getByRole('menuitem', { name: 'Ex' })
    const unnamed = screen.getByRole('menuitem', { name: 'Why' })
    // the icon precedes the label inside the item
    expect(named.firstElementChild).toHaveAttribute('data-quoin-icon')
    expect(named.querySelector('svg')!.innerHTML).not.toBe(unnamed.querySelector('svg')!.innerHTML)
  })
})

describe('BlockCanvas selection scrolling', () => {
  // jsdom has no scrollIntoView; stub it for the assertion and put it back after.
  const original = Element.prototype.scrollIntoView
  afterEach(() => {
    Element.prototype.scrollIntoView = original
  })

  it('scrolls the newly selected block into view, after the frame has resized', async () => {
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    const { select } = setup()
    select('c')
    // deferred a frame so a freshly inserted block is not aimed at a stale layout
    expect(scrollIntoView).not.toHaveBeenCalled()
    await waitFor(() =>
      expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', behavior: 'smooth' }),
    )
  })
})
