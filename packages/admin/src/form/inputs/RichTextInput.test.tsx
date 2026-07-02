import type { FieldInput } from '@quoin/react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RichTextInput } from './RichTextInput'

vi.mock('@quoin/react', () => ({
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
}))

afterEach(cleanup)

const def: FieldInput = { name: 'body', type: 'richtext', label: 'Body' }

describe('RichTextInput', () => {
  it('renders the editor with the string value and the field id', () => {
    render(<RichTextInput value="<p>hi</p>" onChange={() => {}} def={def} />)
    const el = screen.getByTestId('richtext')
    expect(el).toHaveValue('<p>hi</p>')
    expect(el).toHaveAttribute('data-field-id', 'body')
  })

  it('coerces a non-string value to an empty string', () => {
    render(<RichTextInput value={undefined} onChange={() => {}} def={def} />)
    expect(screen.getByTestId('richtext')).toHaveValue('')
  })

  it('forwards editor changes to onChange', () => {
    const onChange = vi.fn()
    render(<RichTextInput value="" onChange={onChange} def={def} />)
    fireEvent.change(screen.getByTestId('richtext'), { target: { value: '<p>new</p>' } })
    expect(onChange).toHaveBeenCalledWith('<p>new</p>')
  })
})
