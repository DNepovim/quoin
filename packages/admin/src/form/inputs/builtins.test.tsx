import type { FieldInput } from '@quoin/react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BooleanInput, BUILTIN_INPUTS, NumberInput, SelectInput, TextInput } from './builtins'

afterEach(cleanup)

const textDef: FieldInput = { name: 'title', type: 'text', label: 'Title' }
const numberDef: FieldInput = { name: 'count', type: 'number', label: 'Count' }
const boolDef: FieldInput = { name: 'draft', type: 'boolean', label: 'Draft' }
const selectDef: FieldInput = {
  name: 'status',
  type: 'select',
  label: 'Status',
  options: ['open', { value: 'closed', label: 'Closed' }],
}

describe('BUILTIN_INPUTS', () => {
  it('registers the baseline scalar types', () => {
    expect(Object.keys(BUILTIN_INPUTS).sort()).toEqual(
      ['blocks', 'boolean', 'date', 'number', 'richtext', 'select', 'text', 'textarea'].sort(),
    )
  })
})

describe('TextInput', () => {
  it('renders the value and emits string changes', () => {
    const onChange = vi.fn()
    render(<TextInput value="hello" onChange={onChange} def={textDef} />)
    const input = screen.getByRole('textbox')
    expect(input).toHaveValue('hello')
    fireEvent.change(input, { target: { value: 'world' } })
    expect(onChange).toHaveBeenCalledWith('world')
  })
})

describe('placeholders', () => {
  it('uses the definition’s placeholder when it declares one', () => {
    render(
      <TextInput value="" onChange={vi.fn()} def={{ ...textDef, placeholder: 'Say something' }} />,
    )
    expect(screen.getByRole('textbox')).toHaveAttribute('placeholder', 'Say something')
  })

  it('falls back to a stand-in so an empty field is never blank', () => {
    render(<TextInput value="" onChange={vi.fn()} def={{ name: 'heroHeadline', type: 'text' }} />)
    expect(screen.getByRole('textbox')).toHaveAttribute('placeholder', 'Hero headline')
  })
})

describe('NumberInput', () => {
  it('emits a number, and undefined when cleared', () => {
    const onChange = vi.fn()
    render(<NumberInput value={3} onChange={onChange} def={numberDef} />)
    const input = screen.getByRole('spinbutton')
    expect(input).toHaveValue(3)
    fireEvent.change(input, { target: { value: '7' } })
    expect(onChange).toHaveBeenCalledWith(7)
    fireEvent.change(input, { target: { value: '' } })
    expect(onChange).toHaveBeenLastCalledWith(undefined)
  })
})

describe('BooleanInput', () => {
  it('emits the checked state', () => {
    const onChange = vi.fn()
    render(<BooleanInput value={false} onChange={onChange} def={boolDef} />)
    const box = screen.getByRole('checkbox')
    expect(box).not.toBeChecked()
    fireEvent.click(box)
    expect(onChange).toHaveBeenCalledWith(true)
  })

  it('marks the checkbox invalid when an error is present', () => {
    render(<BooleanInput value={false} onChange={() => {}} def={boolDef} error="bad" />)
    expect(screen.getByRole('checkbox')).toHaveAttribute('aria-invalid', 'true')
  })
})

describe('SelectInput', () => {
  it('renders options (string + {value,label}) and emits the chosen value', () => {
    const onChange = vi.fn()
    render(<SelectInput value="open" onChange={onChange} def={selectDef} />)
    const select = screen.getByRole('combobox')
    expect(screen.getByRole('option', { name: 'Closed' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'open' })).toBeInTheDocument()
    fireEvent.change(select, { target: { value: 'closed' } })
    expect(onChange).toHaveBeenCalledWith('closed')
  })

  it('emits undefined when the empty placeholder is chosen', () => {
    const onChange = vi.fn()
    render(<SelectInput value="open" onChange={onChange} def={selectDef} />)
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '' } })
    expect(onChange).toHaveBeenCalledWith(undefined)
  })
})
