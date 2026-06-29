import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { createEditorStore } from '../store/editor'
import type { BlockProps } from '../types'
import { BlockCanvas } from './BlockCanvas'
import type { BlockInstance, BlockRegistry } from './types'

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function Stub(_: BlockProps) {
  return <div>stub</div>
}
const registry: BlockRegistry = { x: Stub }
const b = (id: string): BlockInstance => ({ block: 'x', id })

function setup() {
  const store = createEditorStore()
  store.getState().open('home', {
    collection: 'home',
    data: { body: [b('a'), b('b'), b('c')] },
    baseData: { body: [b('a'), b('b'), b('c')] },
  })
  render(
    <BlockCanvas
      store={store}
      docKey="home"
      mode="edit"
      registry={registry}
      blocksPath="body"
      makeDefaultBlock={() => b('NEW')}
    />,
  )
  const order = () =>
    (store.getState().getValue('home', 'body') as BlockInstance[]).map((x) => x.id)
  return { store, order }
}

const ids = ['a', 'b', 'c']

afterEach(cleanup)

describe('BlockCanvas controls', () => {
  it('renders one controls group + block per instance', () => {
    setup()
    // each block exposes a labelled controls group keyed by id
    for (const id of ids) expect(screen.getByTestId(`block-${id}`)).toBeInTheDocument()
  })

  it('move-down reorders via the store', () => {
    const { order } = setup()
    const group = within(screen.getByTestId('block-a'))
    group.getByRole('button', { name: /move down/i }).click()
    expect(order()).toEqual(['b', 'a', 'c'])
  })

  it('move-up reorders via the store', () => {
    const { order } = setup()
    within(screen.getByTestId('block-c'))
      .getByRole('button', { name: /move up/i })
      .click()
    expect(order()).toEqual(['a', 'c', 'b'])
  })

  it('remove deletes the block', () => {
    const { order } = setup()
    within(screen.getByTestId('block-b'))
      .getByRole('button', { name: /remove/i })
      .click()
    expect(order()).toEqual(['a', 'c'])
  })

  it('add inserts a new block below', () => {
    const { order } = setup()
    within(screen.getByTestId('block-a'))
      .getByRole('button', { name: /add below/i })
      .click()
    expect(order()).toEqual(['a', 'NEW', 'b', 'c'])
  })
})
