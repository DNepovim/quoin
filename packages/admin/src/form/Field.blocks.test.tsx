import type { FieldDef } from '@quoin/core'
import type { BlockInstance, BlockProps } from '@quoin/react'
import { createEditorStore } from '@quoin/react'
import { cleanup, render, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { BlockRegistryProvider } from '../blocks/BlockRegistryContext'
import { AdminStoreProvider } from '../store/AdminStoreContext'
import { Field } from './Field'

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function Hero(_: BlockProps) {
  return <div data-testid="hero-block">hero</div>
}

afterEach(cleanup)

describe('Field (blocks)', () => {
  it('renders the block canvas for a blocks field with the docKey wired through', async () => {
    const body: BlockInstance[] = [{ block: 'hero', id: 'a' }]
    const store = createEditorStore()
    store.getState().open('home', { collection: 'home', data: { body }, baseData: { body } })

    const { container } = render(
      <AdminStoreProvider store={store}>
        <BlockRegistryProvider registry={{ hero: Hero }}>
          <Field name="body" def={{ type: 'blocks', label: 'Body' } as FieldDef} docKey="home" />
        </BlockRegistryProvider>
      </AdminStoreProvider>,
    )

    const iframe = container.querySelector('iframe[data-quoin-canvas]') as HTMLIFrameElement
    await waitFor(() => expect(iframe.contentDocument?.body).toBeTruthy())
    expect(
      await within(iframe.contentDocument!.body).findByTestId('hero-block'),
    ).toBeInTheDocument()
  })
})
