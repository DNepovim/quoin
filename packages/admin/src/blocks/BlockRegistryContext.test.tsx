import type { BlockProps, BlockRegistry } from '@quoin/react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { BlockRegistryProvider, useBlockRegistry } from './BlockRegistryContext'

afterEach(cleanup)

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function Hero(_: BlockProps) {
  return <div>hero</div>
}
const registry: BlockRegistry = { hero: Hero }

function Probe() {
  const r = useBlockRegistry()
  return <span data-testid="probe">{Object.keys(r).join(',')}</span>
}

describe('BlockRegistryContext', () => {
  it('provides the registry', () => {
    render(
      <BlockRegistryProvider registry={registry}>
        <Probe />
      </BlockRegistryProvider>,
    )
    expect(screen.getByTestId('probe')).toHaveTextContent('hero')
  })

  it('defaults to an empty registry with no provider', () => {
    render(<Probe />)
    expect(screen.getByTestId('probe')).toHaveTextContent('')
  })
})
