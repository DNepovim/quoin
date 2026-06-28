import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { buildFieldSchema } from './schema'

describe('buildFieldSchema', () => {
  it('required text rejects missing, accepts a string', () => {
    const s = buildFieldSchema({ type: 'text', required: true })
    expect(s.safeParse('hi').success).toBe(true)
    expect(s.safeParse(undefined).success).toBe(false)
  })

  it('optional by default', () => {
    const s = buildFieldSchema({ type: 'text' })
    expect(s.safeParse(undefined).success).toBe(true)
  })

  it('select restricts to options', () => {
    const s = buildFieldSchema({
      type: 'select',
      required: true,
      options: ['a', { value: 'b', label: 'B' }],
    })
    expect(s.safeParse('a').success).toBe(true)
    expect(s.safeParse('b').success).toBe(true)
    expect(s.safeParse('c').success).toBe(false)
  })

  it('image expects a media object with src', () => {
    const s = buildFieldSchema({ type: 'image', required: true })
    expect(s.safeParse({ src: '/a.png', alt: 'x' }).success).toBe(true)
    expect(s.safeParse({ alt: 'x' }).success).toBe(false)
  })

  it('reference single is a string, multiple is an array', () => {
    expect(
      buildFieldSchema({ type: 'reference', collection: 'a', required: true }).safeParse('id')
        .success,
    ).toBe(true)
    expect(
      buildFieldSchema({
        type: 'reference',
        collection: 'a',
        multiple: true,
        required: true,
      }).safeParse(['x', 'y']).success,
    ).toBe(true)
  })

  it('list validates each item against `of`', () => {
    const s = buildFieldSchema({ type: 'list', required: true, of: { type: 'number' } })
    expect(s.safeParse([1, 2]).success).toBe(true)
    expect(s.safeParse([1, 'x']).success).toBe(false)
  })

  it('group validates nested fields', () => {
    const s = buildFieldSchema({
      type: 'group',
      required: true,
      fields: { n: { type: 'number', required: true } },
    })
    expect(s.safeParse({ n: 3 }).success).toBe(true)
    expect(s.safeParse({ n: 'x' }).success).toBe(false)
  })

  it('custom validate is intersected with base schema', () => {
    const s = buildFieldSchema({ type: 'text', required: true, validate: z.string().min(3) })
    expect(s.safeParse('hi').success).toBe(false)
    expect(s.safeParse('hello').success).toBe(true)
  })

  it('default is applied when value is undefined', () => {
    const s = buildFieldSchema({ type: 'number', default: 0 })
    const result = s.safeParse(undefined)
    expect(result.success).toBe(true)
    if (result.success) expect(result.data).toBe(0)
  })

  it('multiselect accepts valid options array and rejects unknown values', () => {
    const s = buildFieldSchema({ type: 'multiselect', required: true, options: ['a', 'b'] })
    expect(s.safeParse(['a', 'b']).success).toBe(true)
    expect(s.safeParse(['a', 'c']).success).toBe(false)
  })

  it('throws when select options list is empty', () => {
    expect(() => buildFieldSchema({ type: 'select', options: [] })).toThrow(
      'select/multiselect field must declare at least one option',
    )
  })
})
