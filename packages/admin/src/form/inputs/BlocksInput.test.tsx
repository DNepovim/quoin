import { createEditorStore } from '@quoin/react'
import type { BlockInstance, BlockProps, FieldInput } from '@quoin/react'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { BlockRegistryProvider } from '../../blocks/BlockRegistryContext'
import { AdminStoreProvider } from '../../store/AdminStoreContext'
import { BlocksInput } from './BlocksInput'

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function Hero(_: BlockProps) {
  return <div data-testid="hero-block">hero</div>
}
const registry = { hero: Hero }
const def: FieldInput = { name: 'body', type: 'blocks', label: 'Body' }

function setup(initial: BlockInstance[] = []) {
  const store = createEditorStore()
  store
    .getState()
    .open('home', { collection: 'home', data: { body: initial }, baseData: { body: initial } })
  render(
    <AdminStoreProvider store={store}>
      <BlockRegistryProvider registry={registry}>
        <BlocksInput value={initial} onChange={() => {}} def={def} docKey="home" />
      </BlockRegistryProvider>
    </AdminStoreProvider>,
  )
  const names = () =>
    (store.getState().getValue('home', 'body') as BlockInstance[]).map((b) => b.block)
  return { store, names }
}

afterEach(cleanup)

describe('BlocksInput', () => {
  it('renders each block instance via the registry', () => {
    setup([{ block: 'hero', id: 'a' }])
    expect(screen.getByTestId('hero-block')).toBeInTheDocument()
  })

  it('adds a block from the palette (bootstraps an empty field)', () => {
    const { names } = setup([])
    fireEvent.click(screen.getByRole('button', { name: /add hero/i }))
    expect(names()).toEqual(['hero'])
  })

  it('removes a block via its controls', () => {
    const { names } = setup([
      { block: 'hero', id: 'a' },
      { block: 'hero', id: 'b' },
    ])
    fireEvent.click(within(screen.getByTestId('block-a')).getByRole('button', { name: /remove/i }))
    expect(names()).toHaveLength(1)
  })
})
