import type { QuoinConfig } from '@quoin/core'
import { createMemoryAdapter, defineConfig } from '@quoin/core'
import type { BlockProps } from '@quoin/react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AdminApp } from './AdminApp'

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function Hero(_: BlockProps) {
  return <div data-testid="hero-block">hero</div>
}

const config: QuoinConfig = {
  collections: {
    home: { type: 'single', label: 'Home', fields: { title: { type: 'text', label: 'Title' } } },
    posts: {
      type: 'multiple',
      label: 'Blog',
      slug: { from: 'title' },
      list: { columns: ['title'] },
      fields: { title: { type: 'text', label: 'Title' } },
    },
  },
}

function renderApp(adapter = createMemoryAdapter()) {
  return render(<AdminApp config={config} adapter={adapter} />)
}

function currentView(container: HTMLElement) {
  return container.querySelector('[data-view]')?.getAttribute('data-view')
}

describe('AdminApp', () => {
  it('renders nav from config and starts on the home view', () => {
    const { container } = renderApp()
    const nav = screen.getByRole('navigation')
    expect(within(nav).getByText('Home')).toBeInTheDocument()
    expect(within(nav).getByText('Blog')).toBeInTheDocument()
    expect(currentView(container)).toBe('home')
  })

  // fireEvent (not native .click()): React 19 + jsdom doesn't flush state updates from a raw native click.
  it('clicking a multiple collection routes to its list view', () => {
    const { container } = renderApp()
    fireEvent.click(within(screen.getByRole('navigation')).getByText('Blog'))
    expect(currentView(container)).toBe('list')
  })

  it('clicking a single collection routes to its document view', () => {
    const { container } = renderApp()
    fireEvent.click(within(screen.getByRole('navigation')).getByText('Home'))
    expect(currentView(container)).toBe('single')
  })

  it('renders the document form when a single collection is selected', async () => {
    const { container } = renderApp()
    fireEvent.click(within(screen.getByRole('navigation')).getByText('Home'))
    expect(await screen.findByLabelText('Title')).toBeInTheDocument()
    expect(container.querySelector('[data-document-form="home"]')).toBeInTheDocument()
  })

  it('publishes an edited document to the adapter', async () => {
    const adapter = createMemoryAdapter()
    renderApp(adapter)
    // open the single Home doc and edit it
    fireEvent.click(within(screen.getByRole('navigation')).getByText('Home'))
    const title = await screen.findByLabelText('Title')
    fireEvent.change(title, { target: { value: 'Committed' } })
    // the publish bar reflects the pending change and commits it
    expect(screen.getByText(/1 pending/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /publish/i }))
    await waitFor(() => expect(screen.getByText(/0 pending/i)).toBeInTheDocument())
    expect(await adapter.read('content/home.json')).not.toBeNull()
  })

  it('renders a blocks field with the provided registry', async () => {
    const blocksConfig = defineConfig({
      collections: {
        home: {
          type: 'single',
          label: 'Home',
          fields: { body: { type: 'blocks', label: 'Body' } },
        },
      },
    })
    const adapter = createMemoryAdapter({
      'content/home.json': JSON.stringify({ body: [{ block: 'hero', id: 'a' }] }),
    })
    const { container } = render(
      <AdminApp config={blocksConfig} adapter={adapter} blocks={{ hero: Hero }} />,
    )
    fireEvent.click(within(screen.getByRole('navigation')).getByText('Home'))
    let iframe: HTMLIFrameElement | null = null
    await waitFor(() => {
      iframe = container.querySelector('iframe[data-quoin-canvas]') as HTMLIFrameElement | null
      expect(iframe?.contentDocument?.body).toBeTruthy()
    })
    expect(
      await within(iframe!.contentDocument!.body).findByTestId('hero-block'),
    ).toBeInTheDocument()
  })

  it('injects canvasStyles into the block canvas iframe', async () => {
    const blocksConfig = defineConfig({
      collections: {
        home: {
          type: 'single',
          label: 'Home',
          fields: { body: { type: 'blocks', label: 'Body' } },
        },
      },
    })
    const adapter = createMemoryAdapter({
      'content/home.json': JSON.stringify({ body: [{ block: 'hero', id: 'a' }] }),
    })
    render(
      <AdminApp
        config={blocksConfig}
        adapter={adapter}
        blocks={{ hero: Hero }}
        canvasStyles={['/site.css']}
      />,
    )
    fireEvent.click(within(screen.getByRole('navigation')).getByText('Home'))
    await waitFor(() => {
      const iframe = document.querySelector('iframe[data-quoin-canvas]') as HTMLIFrameElement | null
      expect(
        iframe?.contentDocument?.head.querySelector('link[rel="stylesheet"][href="/site.css"]'),
      ).toBeTruthy()
    })
  })

  it('edits a block option through the app sidebar', async () => {
    const blocksConfig = defineConfig({
      collections: {
        home: {
          type: 'single',
          label: 'Home',
          fields: { body: { type: 'blocks', label: 'Body' } },
        },
      },
    })
    const adapter = createMemoryAdapter({
      'content/home.json': JSON.stringify({
        body: [{ block: 'hero', id: 'a', options: { align: 'left' } }],
      }),
    })
    render(
      <AdminApp
        config={blocksConfig}
        adapter={adapter}
        blocks={{ hero: Hero }}
        blockConfigs={{
          hero: {
            name: 'hero',
            label: 'Hero',
            options: { align: { type: 'select', label: 'Align', options: ['left', 'center'] } },
          },
        }}
      />,
    )
    fireEvent.click(within(screen.getByRole('navigation')).getByText('Home'))
    fireEvent.click(await screen.findByRole('button', { name: 'Hero' }))
    expect(screen.getByLabelText('Align')).toHaveValue('left')
  })

  it('lists items and opens one from a multiple collection', async () => {
    const adapter = createMemoryAdapter({
      'content/posts/hello.json': JSON.stringify({ title: 'Hello' }),
    })
    const { container } = renderApp(adapter)
    fireEvent.click(within(screen.getByRole('navigation')).getByText('Blog'))
    const row = await screen.findByText('Hello')
    fireEvent.click(row.closest('[data-item]')!)
    expect(container.querySelector('[data-view="item"]')).toBeInTheDocument()
    await screen.findByLabelText('Title')
    expect(container.querySelector('[data-document-form="posts/hello"]')).toBeInTheDocument()
  })
})
