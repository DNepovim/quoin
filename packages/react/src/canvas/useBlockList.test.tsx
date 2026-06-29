import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createEditorStore } from '../store/editor'
import type { BlockInstance } from './types'
import { useBlockList } from './useBlockList'

const b = (id: string): BlockInstance => ({ block: 'x', id })

function setup() {
  const store = createEditorStore()
  store.getState().open('home', {
    collection: 'home',
    data: { body: [b('a'), b('b')] },
    baseData: { body: [b('a'), b('b')] },
  })
  const { result } = renderHook(() => useBlockList(store, 'home', 'body'))
  return { store, result }
}

describe('useBlockList', () => {
  it('reads the blocks array from the store', () => {
    const { result } = setup()
    expect(result.current.blocks.map((x) => x.id)).toEqual(['a', 'b'])
  })

  it('move/insert/remove write back through the store (and are dirty/undoable)', () => {
    const { store, result } = setup()
    act(() => result.current.move(0, 1))
    expect((store.getState().getValue('home', 'body') as BlockInstance[]).map((x) => x.id)).toEqual(
      ['b', 'a'],
    )
    expect(store.getState().isDirty('home')).toBe(true)

    act(() => result.current.insert(0, b('z')))
    expect((store.getState().getValue('home', 'body') as BlockInstance[]).map((x) => x.id)).toEqual(
      ['z', 'b', 'a'],
    )

    act(() => result.current.remove(1))
    expect((store.getState().getValue('home', 'body') as BlockInstance[]).map((x) => x.id)).toEqual(
      ['z', 'a'],
    )

    act(() => store.getState().undo())
    expect((store.getState().getValue('home', 'body') as BlockInstance[]).map((x) => x.id)).toEqual(
      ['z', 'b', 'a'],
    )
  })

  it('returns an empty array when the path holds nothing', () => {
    const store = createEditorStore()
    store.getState().open('home', { collection: 'home', data: {}, baseData: {} })
    const { result } = renderHook(() => useBlockList(store, 'home', 'body'))
    expect(result.current.blocks).toEqual([])
  })
})
