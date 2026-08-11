import type { FieldInput } from '@quoin/react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdminStoreProvider } from '../../store/AdminStoreContext'
import { RichTextInput } from './RichTextInput'

// Only the editor is stubbed — the rest of @quoin/react stays real, because
// AdminStoreContext needs createEditorStore from it.
vi.mock('@quoin/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@quoin/react')>()),
  RichTextEditor: ({
    value,
    onChange,
    fieldId,
    store,
  }: {
    value: string
    onChange: (markdown: string) => void
    fieldId?: string
    store?: unknown
  }) => (
    <textarea
      data-testid="richtext"
      data-field-id={fieldId}
      data-has-store={store ? 'yes' : 'no'}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}))

afterEach(cleanup)

const def: FieldInput = { name: 'body', type: 'richtext', label: 'Body' }

const mount = (node: ReactNode) => render(<AdminStoreProvider>{node}</AdminStoreProvider>)

describe('RichTextInput', () => {
  it('renders the editor with the string value and the field id', () => {
    mount(<RichTextInput value="hi **there**" onChange={() => {}} def={def} />)
    const el = screen.getByTestId('richtext')
    expect(el).toHaveValue('hi **there**')
    expect(el).toHaveAttribute('data-field-id', 'body')
  })

  it('coerces a non-string value to an empty string', () => {
    mount(<RichTextInput value={undefined} onChange={() => {}} def={def} />)
    expect(screen.getByTestId('richtext')).toHaveValue('')
  })

  it('forwards editor changes to onChange', () => {
    const onChange = vi.fn()
    mount(<RichTextInput value="" onChange={onChange} def={def} />)
    fireEvent.change(screen.getByTestId('richtext'), { target: { value: '## new' } })
    expect(onChange).toHaveBeenCalledWith('## new')
  })

  it('hands the editor the store that owns history', () => {
    mount(<RichTextInput value="" onChange={() => {}} def={def} />)
    expect(screen.getByTestId('richtext')).toHaveAttribute('data-has-store', 'yes')
  })
})
