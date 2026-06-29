import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useField } from '../hooks/useField'
import { createEditorStore } from '../store/editor'
import type { BlockProps } from '../types'
import { BlockRenderer } from './BlockRenderer'
import type { BlockInstance, BlockRegistry } from './types'

function Hero({ options }: BlockProps) {
  const title = useField({ name: 'title', type: 'text' })
  return (
    <div>
      <h1>{title.children as string}</h1>
      <span data-testid="variant">{String((options as { variant?: string }).variant)}</span>
    </div>
  )
}
const registry: BlockRegistry = { hero: Hero }

function setup(instance: BlockInstance) {
  const store = createEditorStore()
  store.getState().open('home', {
    collection: 'home',
    data: { body: [instance] },
    baseData: { body: [instance] },
  })
  return store
}

describe('BlockRenderer', () => {
  it('renders the resolved component with field value (via provider path) and options', () => {
    const store = setup({
      block: 'hero',
      id: 'b1',
      fields: { title: 'Hello' },
      options: { variant: 'centered' },
    })
    render(
      <BlockRenderer
        instance={{
          block: 'hero',
          id: 'b1',
          fields: { title: 'Hello' },
          options: { variant: 'centered' },
        }}
        index={0}
        blocksPath="body"
        registry={registry}
        store={store}
        docKey="home"
        mode="edit"
      />,
    )
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Hello')
    expect(screen.getByTestId('variant')).toHaveTextContent('centered')
  })

  it('renders UnknownBlock for an unregistered block name', () => {
    const store = setup({ block: 'nope', id: 'b1' })
    render(
      <BlockRenderer
        instance={{ block: 'nope', id: 'b1' }}
        index={0}
        blocksPath="body"
        registry={registry}
        store={store}
        docKey="home"
        mode="edit"
      />,
    )
    expect(screen.getByText(/unknown block/i)).toBeInTheDocument()
  })
})
