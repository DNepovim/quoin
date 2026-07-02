import type { FieldDef } from '@quoin/core'
import { createInputRegistry, defineInput } from '@quoin/react'
import { describe, expect, it } from 'vitest'
import { BlocksInput } from './inputs/BlocksInput'
import { TextInput } from './inputs/builtins'
import { RichTextInput } from './inputs/RichTextInput'
import { resolveInput } from './resolveInput'

describe('resolveInput', () => {
  it('resolves a built-in type to its component', () => {
    const result = resolveInput({ type: 'text' } as FieldDef)
    expect(result).toEqual({ kind: 'builtin', component: TextInput })
  })

  it('resolves custom:<name> from the registry', () => {
    const color = defineInput<string>({ name: 'color', component: () => null })
    const registry = createInputRegistry([color])
    const result = resolveInput({ type: 'custom:color' } as FieldDef, registry)
    expect(result).toEqual({ kind: 'custom', input: color })
  })

  it('returns a custom result with undefined input when not registered', () => {
    const result = resolveInput({ type: 'custom:missing' } as FieldDef, createInputRegistry([]))
    expect(result).toEqual({ kind: 'custom', input: undefined })
  })

  it('resolves richtext to the built-in editor input', () => {
    const result = resolveInput({ type: 'richtext' } as FieldDef)
    expect(result).toEqual({ kind: 'builtin', component: RichTextInput })
  })

  it('returns undefined for a not-yet-supported built-in type', () => {
    expect(resolveInput({ type: 'image' } as FieldDef)).toBeUndefined()
  })

  it('resolves blocks to the built-in canvas input', () => {
    const result = resolveInput({ type: 'blocks' } as FieldDef)
    expect(result).toEqual({ kind: 'builtin', component: BlocksInput })
  })
})
