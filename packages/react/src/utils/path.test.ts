import { describe, expect, it } from 'vitest'
import { getPath, setPath } from './path'

describe('getPath / setPath', () => {
  it('reads nested values (dot + numeric segments)', () => {
    const o = { a: { b: [{ c: 1 }, { c: 2 }] } }
    expect(getPath(o, 'a.b.1.c')).toBe(2)
    expect(getPath(o, 'a.missing')).toBeUndefined()
  })

  it('sets immutably, leaving the original untouched', () => {
    const o = { a: { b: 1 } }
    const next = setPath(o, 'a.b', 2)
    expect(next).toEqual({ a: { b: 2 } })
    expect(o).toEqual({ a: { b: 1 } }) // original unchanged
  })

  it('sets a top-level key', () => {
    expect(setPath({ x: 1 }, 'y', 5)).toEqual({ x: 1, y: 5 })
  })
})
