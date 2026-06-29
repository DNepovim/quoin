import { describe, expect, it } from 'vitest'
import { insertBlock, moveBlock, removeBlock } from './block-ops'
import type { BlockInstance } from './types'

const b = (id: string): BlockInstance => ({ block: 'x', id })
const ids = (arr: BlockInstance[]) => arr.map((x) => x.id)

describe('block-ops', () => {
  it('moveBlock reorders without mutating the input', () => {
    const input = [b('a'), b('b'), b('c')]
    const out = moveBlock(input, 0, 2)
    expect(ids(out)).toEqual(['b', 'c', 'a'])
    expect(ids(input)).toEqual(['a', 'b', 'c']) // unchanged
  })

  it('insertBlock inserts at the index', () => {
    expect(ids(insertBlock([b('a'), b('c')], 1, b('b')))).toEqual(['a', 'b', 'c'])
  })

  it('removeBlock removes at the index', () => {
    expect(ids(removeBlock([b('a'), b('b'), b('c')], 1))).toEqual(['a', 'c'])
  })
})
