import { describe, expect, it } from 'vitest'
import { createInputRegistry, defineInput } from './defineInput'

const ColorInput = defineInput<string>({
  name: 'color',
  component: ({ value }) => <span>{String(value)}</span>,
  defaultValue: '#000000',
})

describe('defineInput / createInputRegistry', () => {
  it('registers and resolves a custom input by name', () => {
    const registry = createInputRegistry([ColorInput])
    expect(registry.has('color')).toBe(true)
    expect(registry.has('nope')).toBe(false)
    expect(registry.get('color')?.defaultValue).toBe('#000000')
  })

  it('keeps the input definition shape', () => {
    expect(ColorInput.name).toBe('color')
    expect(typeof ColorInput.component).toBe('function')
  })
})
