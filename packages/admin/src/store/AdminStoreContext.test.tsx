import { createEditorStore } from '@quoin/react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AdminStoreProvider, useEditorStore } from './AdminStoreContext'

afterEach(cleanup)

function Probe() {
  const store = useEditorStore()
  return <span data-testid="probe">{typeof store.getState}</span>
}

describe('AdminStoreContext', () => {
  it('provides the injected store', () => {
    const store = createEditorStore()
    render(
      <AdminStoreProvider store={store}>
        <Probe />
      </AdminStoreProvider>,
    )
    expect(screen.getByTestId('probe')).toHaveTextContent('function')
  })

  it('throws when used outside the provider', () => {
    expect(() => render(<Probe />)).toThrow(/AdminStoreProvider/)
  })
})
