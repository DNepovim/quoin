import { createEditorStore } from '@quoin/react'
import type { BlockInstance, BlockProps, FieldInput } from '@quoin/react'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { BlockConfigProvider } from '../../blocks/BlockConfigContext'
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
  const { container } = render(
    <AdminStoreProvider store={store}>
      <BlockRegistryProvider registry={registry}>
        <BlockConfigProvider
          configs={{
            hero: {
              name: 'hero',
              label: 'hero',
              options: { align: { type: 'select', label: 'Align', options: ['left', 'center'] } },
            },
          }}
        >
          <BlocksInput value={initial} onChange={() => {}} def={def} docKey="home" />
        </BlockConfigProvider>
      </BlockRegistryProvider>
    </AdminStoreProvider>,
  )
  const names = () =>
    (store.getState().getValue('home', 'body') as BlockInstance[]).map((b) => b.block)
  return { store, names, container }
}

async function frame(container: HTMLElement): Promise<HTMLElement> {
  const iframe = container.querySelector('iframe[data-quoin-canvas]') as HTMLIFrameElement | null
  if (!iframe) throw new Error('no canvas iframe')
  await waitFor(() => expect(iframe.contentDocument?.body).toBeTruthy())
  return iframe.contentDocument!.body
}

afterEach(cleanup)

describe('BlocksInput', () => {
  it('renders each block instance via the registry', async () => {
    const { container } = setup([{ block: 'hero', id: 'a' }])
    const body = await frame(container)
    expect(await within(body).findByTestId('hero-block')).toBeInTheDocument()
  })

  it('adds a block from the palette (bootstraps an empty field)', async () => {
    const { names, container } = setup([])
    // the palette lives OUTSIDE the iframe (admin chrome) — query it via screen
    fireEvent.click(screen.getByRole('button', { name: /add hero/i }))
    await waitFor(() => expect(names()).toEqual(['hero']))
    await frame(container) // sanity: the frame exists
  })

  it('removes a block via its controls', async () => {
    const { names, container } = setup([
      { block: 'hero', id: 'a' },
      { block: 'hero', id: 'b' },
    ])
    const body = await frame(container)
    const row = await within(body).findByTestId('block-a')
    fireEvent.click(within(row).getByRole('button', { name: /remove/i }))
    await waitFor(() => expect(names()).toHaveLength(1))
  })

  it('edits a block option from the sidebar', async () => {
    const { store } = setup([{ block: 'hero', id: 'a', options: { align: 'left' } }])
    // select the block in the sidebar, then edit its option
    fireEvent.click(screen.getByRole('button', { name: 'hero' }))
    const select = screen.getByLabelText('Align')
    fireEvent.change(select, { target: { value: 'center' } })
    await waitFor(() =>
      expect(store.getState().getValue('home', 'body.0.options.align')).toBe('center'),
    )
  })
})
