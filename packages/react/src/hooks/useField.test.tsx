import { act, fireEvent, render, renderHook } from '@testing-library/react'
import React from 'react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { QuoinFieldProvider } from '../context/FieldContext'
import { createEditorStore } from '../store/editor'
import { useField } from './useField'

function editWrapper(store = createEditorStore()) {
  store.getState().open('home', {
    collection: 'home',
    data: { title: 'A', cta: { href: '/x' } },
    baseData: { title: 'A', cta: { href: '/x' } },
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QuoinFieldProvider mode="edit" store={store} docKey="home" blockId="b1">
      {children}
    </QuoinFieldProvider>
  )
  return { store, wrapper }
}

describe('useField — edit mode', () => {
  it('reads value + children for text, exposes setValue, registers the field', () => {
    const { store, wrapper } = editWrapper()
    const { result } = renderHook(() => useField({ name: 'title', type: 'text', label: 'Title' }), {
      wrapper,
    })
    expect(result.current.value).toBe('A')
    expect(result.current.children).toBe('A')
    expect(result.current['data-quoin-field']).toBeDefined()
    expect(
      store
        .getState()
        .getFields('b1')
        .map((f) => f.name),
    ).toContain('title')

    act(() => result.current.setValue!('B'))
    expect(store.getState().getValue('home', 'title')).toBe('B')
  })

  it('spreads object value for link types (href readable)', () => {
    const { wrapper } = editWrapper()
    const { result } = renderHook(() => useField({ name: 'cta', type: 'link', label: 'CTA' }), {
      wrapper,
    })
    expect((result.current as { href?: string }).href).toBe('/x')
  })
})

describe('useField — stability (no thrashing)', () => {
  it('does not re-register the field on plain rerender (inline object literal)', () => {
    const { store, wrapper } = editWrapper()
    const { rerender } = renderHook(
      () => useField({ name: 'title', type: 'text', label: 'Title' }),
      {
        wrapper,
      },
    )
    const firstRef = store.getState().getFields('b1')
    rerender()
    const secondRef = store.getState().getFields('b1')
    expect(secondRef).toBe(firstRef)
    expect(secondRef).toHaveLength(1)
  })
})

describe('useField — no provider (fallback store)', () => {
  it('returns a value without throwing and exposes no setValue', () => {
    const { result } = renderHook(() => useField({ name: 'x', type: 'text' }))
    expect(result.current.value).toBeUndefined()
    expect(result.current.setValue).toBeUndefined()
  })
})

describe('useField — public mode', () => {
  it('returns the value with no setValue and does not register', () => {
    const store = createEditorStore()
    store
      .getState()
      .open('home', { collection: 'home', data: { title: 'Hello' }, baseData: { title: 'Hello' } })
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QuoinFieldProvider mode="public" store={store} docKey="home" blockId="b1">
        {children}
      </QuoinFieldProvider>
    )
    const { result } = renderHook(() => useField({ name: 'title', type: 'text' }), { wrapper })
    expect(result.current.value).toBe('Hello')
    expect(result.current.children).toBe('Hello')
    expect(result.current.setValue).toBeUndefined()
    expect(store.getState().getFields('b1')).toEqual([])
  })
})

describe('useField — in-place text editing', () => {
  it('edit-mode text field exposes a ref and edits write to the store', () => {
    const store = createEditorStore()
    store.getState().open('home', {
      collection: 'home',
      data: { title: 'A' },
      baseData: { title: 'A' },
    })

    function Heading() {
      const f = useField({ name: 'title', type: 'text' })
      return <h1 {...(f as React.HTMLAttributes<HTMLHeadingElement>)} />
    }
    const { container } = render(
      <QuoinFieldProvider mode="edit" store={store} docKey="home" blockId="b1">
        <Heading />
      </QuoinFieldProvider>,
    )
    const h1 = container.querySelector('h1') as HTMLElement
    expect(h1).toBeTruthy()
    expect(h1.getAttribute('contenteditable')).toBeTruthy()

    h1.textContent = 'B'
    fireEvent.input(h1)
    expect(store.getState().getValue('home', 'title')).toBe('B')
  })

  it('public-mode text field is not editable (no ref/contentEditable)', () => {
    const store = createEditorStore()
    store
      .getState()
      .open('home', { collection: 'home', data: { title: 'A' }, baseData: { title: 'A' } })

    function Heading() {
      const f = useField({ name: 'title', type: 'text' })
      return <h1 {...(f as React.HTMLAttributes<HTMLHeadingElement>)} />
    }
    const { container } = render(
      <QuoinFieldProvider mode="public" store={store} docKey="home" blockId="b1">
        <Heading />
      </QuoinFieldProvider>,
    )
    const h1 = container.querySelector('h1') as HTMLElement
    expect(h1.getAttribute('contenteditable')).toBeFalsy()
  })

  it('edit-mode non-text field has no ref', () => {
    const store = createEditorStore()
    store.getState().open('home', {
      collection: 'home',
      data: { hero: { src: '/a.png' } },
      baseData: { hero: { src: '/a.png' } },
    })
    const { result } = renderHook(() => useField({ name: 'hero', type: 'image' }), {
      wrapper: ({ children }) => (
        <QuoinFieldProvider mode="edit" store={store} docKey="home" blockId="b1">
          {children}
        </QuoinFieldProvider>
      ),
    })
    expect((result.current as { ref?: unknown }).ref).toBeUndefined()
  })
})
