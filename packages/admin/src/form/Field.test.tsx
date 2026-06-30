// packages/admin/src/form/Field.test.tsx
import type { FieldDef } from '@quoin/core'
import { createEditorStore } from '@quoin/react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AdminStoreProvider } from '../store/AdminStoreContext'
import { Field } from './Field'

afterEach(cleanup)

function setup(def: FieldDef, name: string, data: Record<string, unknown> = {}) {
  const store = createEditorStore()
  store.getState().open('home', { collection: 'home', data, baseData: data })
  const utils = render(
    <AdminStoreProvider store={store}>
      <Field name={name} def={def} docKey="home" />
    </AdminStoreProvider>,
  )
  return { store, ...utils }
}

describe('Field', () => {
  it('renders the label and the stored value', () => {
    setup({ type: 'text', label: 'Title' } as FieldDef, 'title', { title: 'Hi' })
    expect(screen.getByText('Title')).toBeInTheDocument()
    expect(screen.getByRole('textbox')).toHaveValue('Hi')
  })

  it('writes edits back to the store', () => {
    const { store } = setup({ type: 'text', label: 'Title' } as FieldDef, 'title', { title: 'a' })
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'abc' } })
    expect(store.getState().getValue('home', 'title')).toBe('abc')
  })

  it('shows a required error only after the field is blurred', () => {
    setup({ type: 'text', label: 'Title', required: true } as FieldDef, 'title', { title: '' })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    fireEvent.blur(screen.getByRole('textbox'))
    expect(screen.getByRole('alert')).toHaveTextContent(/required/i)
  })

  it('hides the field when showIf returns false', () => {
    const def = {
      type: 'text',
      label: 'Subtitle',
      showIf: (doc: Record<string, unknown>) => doc.show === true,
    } as FieldDef
    setup(def, 'subtitle', { show: false })
    expect(screen.queryByText('Subtitle')).not.toBeInTheDocument()
  })

  it('renders an unsupported placeholder for types with no input', () => {
    setup({ type: 'blocks', label: 'Body' } as FieldDef, 'body')
    expect(screen.getByText(/unsupported/i)).toBeInTheDocument()
  })
})
