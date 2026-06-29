import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { RichText } from './RichText'

// Mock the editor so the edit-branch test doesn't depend on Tiptap-in-jsdom.
vi.mock('./RichTextEditor', () => ({
  RichTextEditor: ({ value, fieldId }: { value: string; fieldId?: string }) => (
    <div data-testid="rt-editor" data-value={value} data-field={fieldId} />
  ),
}))

describe('RichText', () => {
  it('public mode renders the stored HTML', () => {
    const { container } = render(<RichText field={{ value: '<p>hi <strong>there</strong></p>' }} />)
    const host = container.querySelector('[data-quoin-richtext]') as HTMLElement
    expect(host).toBeTruthy()
    expect(host.querySelector('strong')?.textContent).toBe('there')
  })

  it('public mode with no value renders empty', () => {
    const { container } = render(<RichText field={{}} />)
    const host = container.querySelector('[data-quoin-richtext]') as HTMLElement
    expect(host).toBeTruthy()
    expect(host.innerHTML).toBe('')
  })

  it('edit mode (setValue present) renders the editor with the value', () => {
    const setValue = vi.fn()
    const { getByTestId, container } = render(
      <RichText field={{ value: '<p>x</p>', setValue, 'data-quoin-field': 'd:b:body' }} />,
    )
    expect(getByTestId('rt-editor').getAttribute('data-value')).toBe('<p>x</p>')
    expect(getByTestId('rt-editor').getAttribute('data-field')).toBe('d:b:body')
    expect(container.querySelector('[data-quoin-richtext]')).toBeNull()
  })
})
