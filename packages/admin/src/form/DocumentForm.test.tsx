// packages/admin/src/form/DocumentForm.test.tsx
import type { CollectionDef } from '@quoin/core'
import { createEditorStore } from '@quoin/react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AdminStoreProvider } from '../store/AdminStoreContext'
import { DocumentForm } from './DocumentForm'

afterEach(cleanup)

const def: CollectionDef = {
  type: 'single',
  label: 'Home',
  fields: {
    title: { type: 'text', label: 'Title', default: 'Untitled' },
    count: { type: 'number', label: 'Count' },
  },
}

function setup() {
  const store = createEditorStore()
  const utils = render(
    <AdminStoreProvider store={store}>
      <DocumentForm collection="home" def={def} docKey="home" />
    </AdminStoreProvider>,
  )
  return { store, ...utils }
}

describe('DocumentForm', () => {
  it('seeds the document with field defaults and renders a field per definition', () => {
    const { store } = setup()
    expect(store.getState().getValue('home', 'title')).toBe('Untitled')
    expect(screen.getByLabelText('Title')).toHaveValue('Untitled')
    expect(screen.getByLabelText('Count')).toBeInTheDocument()
  })

  it('renders fields in declared order', () => {
    setup()
    const fields = document.querySelectorAll('[data-quoin-field]')
    expect([...fields].map((f) => f.getAttribute('data-quoin-field'))).toEqual(['title', 'count'])
  })

  it('editing a field updates the store and marks the document dirty', () => {
    const { store } = setup()
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Hello' } })
    expect(store.getState().getValue('home', 'title')).toBe('Hello')
    expect(store.getState().isDirty('home')).toBe(true)
  })

  it('does not reopen an already-open document', () => {
    const store = createEditorStore()
    store
      .getState()
      .open('home', { collection: 'home', data: { title: 'Kept' }, baseData: { title: 'Kept' } })
    render(
      <AdminStoreProvider store={store}>
        <DocumentForm collection="home" def={def} docKey="home" />
      </AdminStoreProvider>,
    )
    expect(store.getState().getValue('home', 'title')).toBe('Kept')
  })
})
