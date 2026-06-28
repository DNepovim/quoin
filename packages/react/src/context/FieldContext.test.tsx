import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { createEditorStore } from '../store/editor'
import { QuoinFieldProvider, useFieldContext } from './FieldContext'

describe('FieldContext', () => {
  it('returns null with no provider', () => {
    const { result } = renderHook(() => useFieldContext())
    expect(result.current).toBeNull()
  })

  it('exposes the provided context value', () => {
    const store = createEditorStore()
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QuoinFieldProvider mode="edit" store={store} docKey="home" blockId="b1">
        {children}
      </QuoinFieldProvider>
    )
    const { result } = renderHook(() => useFieldContext(), { wrapper })
    expect(result.current?.mode).toBe('edit')
    expect(result.current?.docKey).toBe('home')
    expect(result.current?.blockId).toBe('b1')
    expect(result.current?.blockPath).toBe('')
  })
})
