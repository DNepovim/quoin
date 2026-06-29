import { fireEvent, render } from '@testing-library/react'
import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useInlineEditable } from './useInlineEditable'

function Harness({
  active,
  value = 'hello',
  onChange,
}: {
  active: boolean
  value?: string
  onChange: (t: string) => void
}) {
  const { ref } = useInlineEditable(active, value, onChange)
  return (
    <p ref={ref} data-testid="t">
      hello
    </p>
  )
}

describe('useInlineEditable', () => {
  it('sets contenteditable and fires onChange via input event when active', () => {
    const onChange = vi.fn()
    const { container } = render(<Harness active value="hello" onChange={onChange} />)
    const el = container.querySelector('[data-testid="t"]') as HTMLElement

    expect(el.getAttribute('contenteditable')).toBe('true')

    el.textContent = 'world'
    fireEvent.input(el)

    expect(onChange).toHaveBeenCalledOnce()
    expect(onChange).toHaveBeenCalledWith('world')
  })

  it('does not set contenteditable or call onChange when inactive', () => {
    const onChange = vi.fn()
    const { container } = render(<Harness active={false} value="hello" onChange={onChange} />)
    const el = container.querySelector('[data-testid="t"]') as HTMLElement

    expect(el.getAttribute('contenteditable')).toBeNull()

    fireEvent.input(el)

    expect(onChange).not.toHaveBeenCalled()
  })

  it('attaches editing on toggle to active and removes attribute on unmount', () => {
    const onChange = vi.fn()
    const { container, rerender, unmount } = render(
      <Harness active={false} value="hello" onChange={onChange} />,
    )
    const el = container.querySelector('[data-testid="t"]') as HTMLElement

    // Initially inactive — no contenteditable
    expect(el.getAttribute('contenteditable')).toBeNull()

    // Toggle to active
    rerender(<Harness active value="hello" onChange={onChange} />)
    expect(el.getAttribute('contenteditable')).toBe('true')

    // Unmount cleans up the attribute
    unmount()
    expect(el.getAttribute('contenteditable')).toBeNull()
  })

  it('seeds element text when active and not focused', () => {
    const onChange = vi.fn()
    const { container } = render(<Harness active value="initial" onChange={onChange} />)
    const el = container.querySelector('[data-testid="t"]') as HTMLElement

    expect(el.textContent).toBe('initial')
  })

  it('does not overwrite text when element is focused', () => {
    const onChange = vi.fn()
    const { container, rerender } = render(<Harness active value="first" onChange={onChange} />)
    const el = container.querySelector('[data-testid="t"]') as HTMLElement

    // Seed should have set textContent to 'first'
    expect(el.textContent).toBe('first')

    // Focus the element (simulates user typing)
    el.focus()

    // Simulate user having typed something
    el.textContent = 'first-typed'

    // Rerender with a new external value — the focus guard should prevent overwrite
    rerender(<Harness active value="external-update" onChange={onChange} />)

    // Text should NOT be overwritten because element is focused
    expect(el.textContent).toBe('first-typed')
  })
})
