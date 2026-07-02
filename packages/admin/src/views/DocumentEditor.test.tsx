import { createMemoryAdapter } from '@quoin/core'
import type { CollectionDef } from '@quoin/core'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AdapterProvider } from '../data/AdapterContext'
import { AdminStoreProvider } from '../store/AdminStoreContext'
import { DocumentEditor } from './DocumentEditor'

afterEach(cleanup)

const home: CollectionDef = {
  type: 'single',
  label: 'Home',
  fields: { title: { type: 'text', label: 'Title' } },
}

function renderEditor(adapter = createMemoryAdapter()) {
  return render(
    <AdapterProvider adapter={adapter}>
      <AdminStoreProvider>
        <DocumentEditor collection="home" def={home} />
      </AdminStoreProvider>
    </AdapterProvider>,
  )
}

describe('DocumentEditor', () => {
  it('renders the form seeded with the loaded document', async () => {
    const adapter = createMemoryAdapter({
      'content/home.json': JSON.stringify({ title: 'Loaded' }),
    })
    renderEditor(adapter)
    await waitFor(() => expect(screen.getByLabelText('Title')).toHaveValue('Loaded'))
  })

  it('renders the form for a missing document (new)', async () => {
    renderEditor()
    expect(await screen.findByLabelText('Title')).toBeInTheDocument()
  })
})
