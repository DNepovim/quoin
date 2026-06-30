import type { FieldDef } from '@quoin/core'
import { describe, expect, it } from 'vitest'
import { validateField } from './validateField'

describe('validateField', () => {
  it('flags a required field that is empty', () => {
    const def = { type: 'text', label: 'Title', required: true } as FieldDef
    expect(validateField(def, '')).toMatch(/required/i)
    expect(validateField(def, undefined)).toMatch(/required/i)
  })

  it('passes a required field with a value', () => {
    const def = { type: 'text', label: 'Title', required: true } as FieldDef
    expect(validateField(def, 'hello')).toBeUndefined()
  })

  it('allows an empty optional field', () => {
    const def = { type: 'text', label: 'Subtitle' } as FieldDef
    expect(validateField(def, undefined)).toBeUndefined()
  })

  it('flags a value that violates the field type schema', () => {
    const def = { type: 'number', label: 'Count', required: true } as FieldDef
    expect(validateField(def, 'not-a-number')).toBeDefined()
  })
})
