import type { BlockConfig } from '@quoin/core'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { BlockConfigProvider, useBlockConfigs } from './BlockConfigContext'

afterEach(cleanup)

const configs: Record<string, BlockConfig> = {
  hero: { name: 'hero', label: 'Hero', options: { align: { type: 'text' } } },
}

function Probe() {
  const c = useBlockConfigs()
  return <span data-testid="probe">{Object.keys(c).join(',')}</span>
}

describe('BlockConfigContext', () => {
  it('provides the configs', () => {
    render(
      <BlockConfigProvider configs={configs}>
        <Probe />
      </BlockConfigProvider>,
    )
    expect(screen.getByTestId('probe')).toHaveTextContent('hero')
  })

  it('defaults to empty with no provider', () => {
    render(<Probe />)
    expect(screen.getByTestId('probe')).toHaveTextContent('')
  })
})
