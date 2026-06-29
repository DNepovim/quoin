import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useAdminRouter } from './useAdminRouter'

describe('useAdminRouter', () => {
  it('starts at home and navigates', () => {
    const { result } = renderHook(() => useAdminRouter())
    expect(result.current.route).toEqual({ kind: 'home' })

    act(() => result.current.openCollection('posts'))
    expect(result.current.route).toEqual({ kind: 'collection', collection: 'posts' })

    act(() => result.current.openItem('posts', 'hello'))
    expect(result.current.route).toEqual({ kind: 'item', collection: 'posts', slug: 'hello' })

    act(() => result.current.goHome())
    expect(result.current.route).toEqual({ kind: 'home' })
  })

  it('honors an initial route', () => {
    const { result } = renderHook(() => useAdminRouter({ kind: 'collection', collection: 'home' }))
    expect(result.current.route).toEqual({ kind: 'collection', collection: 'home' })
  })
})
