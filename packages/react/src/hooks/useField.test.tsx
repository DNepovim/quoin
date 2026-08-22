import { fireEvent, render, renderHook } from '@testing-library/react'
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
  it('edit-mode text field: value is set, children/setValue absent, data-quoin-field defined, field registered', () => {
    const { store, wrapper } = editWrapper()
    const { result } = renderHook(() => useField({ name: 'title', type: 'text', label: 'Title' }), {
      wrapper,
    })
    expect(result.current.value).toBe('A')
    // Active inline-text: hook owns the DOM text — no children, no setValue on spread
    expect(result.current.children).toBeUndefined()
    expect(result.current.setValue).toBeUndefined()
    expect(result.current['data-quoin-field']).toBeDefined()
    expect(
      store
        .getState()
        .getFields('b1')
        .map((f) => f.name),
    ).toContain('title')
  })

  it('exposes a richtext field’s restriction so the editor can narrow itself', () => {
    const { wrapper } = editWrapper()
    const { result } = renderHook(
      () => useField({ name: 'excerpt', type: 'richtext', inline: true, marks: ['bold', 'link'] }),
      { wrapper },
    )
    expect(result.current.restrict).toEqual({
      inline: true,
      marks: ['bold', 'link'],
      nodes: undefined,
    })
  })

  it('leaves the restriction undefined for other field types', () => {
    const { wrapper } = editWrapper()
    const { result } = renderHook(() => useField({ name: 'cta', type: 'link' }), { wrapper })
    expect(result.current.restrict).toBeUndefined()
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

describe('useField — defaults and placeholders', () => {
  function renderHeading(
    data: Record<string, unknown>,
    def: { name: string; type: 'text'; label?: string; placeholder?: string; default?: unknown },
  ) {
    const store = createEditorStore()
    store.getState().open('home', { collection: 'home', data, baseData: data })
    function Heading() {
      const f = useField(def)
      return <h1 {...f} />
    }
    const { container } = render(
      <QuoinFieldProvider mode="edit" store={store} docKey="home" blockId="b1">
        <Heading />
      </QuoinFieldProvider>,
    )
    return { store, h1: container.querySelector('h1') as HTMLElement }
  }

  it('seeds an unset field from the definition default', () => {
    const { h1 } = renderHeading({}, { name: 'title', type: 'text', default: 'Untitled' })
    expect(h1.textContent).toBe('Untitled')
  })

  it('prefers a stored value over the default', () => {
    const { h1 } = renderHeading({ title: 'Real' }, { name: 'title', type: 'text', default: 'Def' })
    expect(h1.textContent).toBe('Real')
  })

  it('exposes the declared placeholder for an empty field', () => {
    const { h1 } = renderHeading({}, { name: 'title', type: 'text', placeholder: 'Say something' })
    expect(h1.textContent).toBe('')
    expect(h1.getAttribute('data-quoin-placeholder')).toBe('Say something')
  })

  it('falls back to a stand-in derived from the field name', () => {
    const { h1 } = renderHeading({}, { name: 'heroHeadline', type: 'text' })
    expect(h1.getAttribute('data-quoin-placeholder')).toBe('Hero headline')
  })

  it('installs the placeholder rule in the element’s own document', () => {
    const { h1 } = renderHeading({}, { name: 'title', type: 'text' })
    expect(h1.ownerDocument.getElementById('quoin-placeholder-style')).toBeTruthy()
  })

  it('never writes the placeholder into the store', () => {
    const { store } = renderHeading({}, { name: 'title', type: 'text', placeholder: 'Type here' })
    expect(store.getState().getValue('home', 'title')).toBeUndefined()
  })

  it('clears the stray <br> on delete so the placeholder reappears', () => {
    const { h1 } = renderHeading({ title: 'A' }, { name: 'title', type: 'text' })
    h1.focus()
    h1.innerHTML = '<br>'
    fireEvent.input(h1)
    expect(h1.innerHTML).toBe('')
  })

  it('public mode gets no placeholder attribute', () => {
    const store = createEditorStore()
    store.getState().open('home', { collection: 'home', data: {}, baseData: {} })
    function Heading() {
      const f = useField({ name: 'title', type: 'text' })
      return <h1 {...f} />
    }
    const { container } = render(
      <QuoinFieldProvider mode="public" store={store} docKey="home" blockId="b1">
        <Heading />
      </QuoinFieldProvider>,
    )
    const h1 = container.querySelector('h1') as HTMLElement
    expect(h1.getAttribute('data-quoin-placeholder')).toBeNull()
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
      return <h1 {...f} />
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
      return <h1 {...f} />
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

  it('multi-char typing does not clobber text (focus guard prevents seeding while focused)', () => {
    const store = createEditorStore()
    store.getState().open('home', {
      collection: 'home',
      data: { title: 'A' },
      baseData: { title: 'A' },
    })

    function Heading() {
      const f = useField({ name: 'title', type: 'text' })
      return <h1 {...f} />
    }
    const { container } = render(
      <QuoinFieldProvider mode="edit" store={store} docKey="home" blockId="b1">
        <Heading />
      </QuoinFieldProvider>,
    )
    const h1 = container.querySelector('h1') as HTMLElement
    expect(h1.getAttribute('contenteditable')).toBeTruthy()

    // Simulate user focusing and typing 'Bo' then 'Bob'
    h1.focus()
    h1.textContent = 'Bo'
    fireEvent.input(h1)
    h1.textContent = 'Bob'
    fireEvent.input(h1)

    // Store should have latest value
    expect(store.getState().getValue('home', 'title')).toBe('Bob')
    // Hook must NOT have clobbered the text mid-typing (focus guard)
    expect(h1.textContent).toBe('Bob')
  })
})
