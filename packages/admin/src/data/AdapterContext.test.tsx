import { createMemoryAdapter } from '@quoin/core'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AdapterProvider, useAdapter } from './AdapterContext'

afterEach(cleanup)

function Probe() {
  const adapter = useAdapter()
  return <span data-testid="probe">{typeof adapter.read}</span>
}

describe('AdapterContext', () => {
  it('provides the adapter', () => {
    render(
      <AdapterProvider adapter={createMemoryAdapter()}>
        <Probe />
      </AdapterProvider>,
    )
    expect(screen.getByTestId('probe')).toHaveTextContent('function')
  })

  it('throws when used outside the provider', () => {
    expect(() => render(<Probe />)).toThrow(/AdapterProvider/)
  })
})
