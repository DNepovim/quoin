// packages/admin/src/form/Field.richtext.test.tsx
import type { FieldDef } from '@quoin/core'
import { createEditorStore } from '@quoin/react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdminStoreProvider } from '../store/AdminStoreContext'
import { Field } from './Field'

vi.mock('@quoin/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@quoin/react')>()
  return {
    ...actual,
    RichTextEditor: ({
      value,
      onChange,
      fieldId,
    }: {
      value: string
      onChange: (html: string) => void
      fieldId?: string
    }) => (
      <textarea
        data-testid="richtext"
        data-field-id={fieldId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    ),
  }
})

afterEach(cleanup)

describe('Field (richtext)', () => {
  it('renders the richtext editor and routes edits to the store', () => {
    const store = createEditorStore()
    store.getState().open('home', {
      collection: 'home',
      data: { body: '<p>hi</p>' },
      baseData: { body: '<p>hi</p>' },
    })

    render(
      <AdminStoreProvider store={store}>
        <Field name="body" def={{ type: 'richtext', label: 'Body' } as FieldDef} docKey="home" />
      </AdminStoreProvider>,
    )

    const el = screen.getByTestId('richtext')
    expect(el).toHaveValue('<p>hi</p>')
    expect(el).toHaveAttribute('data-field-id', 'body')

    fireEvent.change(el, { target: { value: '<p>edited</p>' } })
    expect(store.getState().getValue('home', 'body')).toBe('<p>edited</p>')
  })
})
