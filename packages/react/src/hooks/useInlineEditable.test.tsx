import { fireEvent, render } from '@testing-library/react'
import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useInlineEditable } from './useInlineEditable'

function Harness({ active, onChange }: { active: boolean; onChange: (t: string) => void }) {
  const { ref } = useInlineEditable(active, onChange)
  return (
    <p ref={ref as React.Ref<HTMLParagraphElement>} data-testid="t">
      hello
    </p>
  )
}

describe('useInlineEditable', () => {
  it('sets contenteditable and fires onChange via input event when active', () => {
    const onChange = vi.fn()
    const { container } = render(<Harness active onChange={onChange} />)
    const el = container.querySelector('[data-testid="t"]') as HTMLElement

    expect(el.getAttribute('contenteditable')).toBe('true')

    el.textContent = 'world'
    fireEvent.input(el)

    expect(onChange).toHaveBeenCalledOnce()
    expect(onChange).toHaveBeenCalledWith('world')
  })

  it('does not set contenteditable or call onChange when inactive', () => {
    const onChange = vi.fn()
    const { container } = render(<Harness active={false} onChange={onChange} />)
    const el = container.querySelector('[data-testid="t"]') as HTMLElement

    expect(el.getAttribute('contenteditable')).toBeNull()

    fireEvent.input(el)

    expect(onChange).not.toHaveBeenCalled()
  })

  it('attaches editing on toggle to active and removes attribute on unmount', () => {
    const onChange = vi.fn()
    const { container, rerender, unmount } = render(<Harness active={false} onChange={onChange} />)
    const el = container.querySelector('[data-testid="t"]') as HTMLElement

    // Initially inactive — no contenteditable
    expect(el.getAttribute('contenteditable')).toBeNull()

    // Toggle to active
    rerender(<Harness active onChange={onChange} />)
    expect(el.getAttribute('contenteditable')).toBe('true')

    // Unmount cleans up the attribute
    unmount()
    expect(el.getAttribute('contenteditable')).toBeNull()
  })
})
