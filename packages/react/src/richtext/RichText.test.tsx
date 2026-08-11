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
  it('public mode renders the stored Markdown as HTML', () => {
    const { container } = render(<RichText field={{ value: 'hi **there**' }} />)
    const host = container.querySelector('[data-quoin-richtext]') as HTMLElement
    expect(host).toBeTruthy()
    expect(host.querySelector('strong')?.textContent).toBe('there')
  })

  it('public mode renders block structure', () => {
    const { container } = render(<RichText field={{ value: '## Title\n\n- a\n- b' }} />)
    const host = container.querySelector('[data-quoin-richtext]') as HTMLElement
    expect(host.querySelector('h2')?.textContent).toBe('Title')
    expect(host.querySelectorAll('li')).toHaveLength(2)
  })

  it('public mode with no value renders empty', () => {
    const { container } = render(<RichText field={{}} />)
    const host = container.querySelector('[data-quoin-richtext]') as HTMLElement
    expect(host).toBeTruthy()
    expect(host.innerHTML).toBe('')
  })

  it('public mode does not render raw HTML embedded in the stored value', () => {
    // The bounded schema is the sanitiser (spec §3.4). This path uses
    // dangerouslySetInnerHTML, and stored content can arrive through a pull
    // request from someone who is not the author.
    const { container } = render(
      <RichText field={{ value: 'before <img src=x onerror=alert(1)> after' }} />,
    )
    const host = container.querySelector('[data-quoin-richtext]') as HTMLElement
    expect(host.querySelector('img')).toBeNull()
    expect(host.textContent).toContain('before')
  })

  it('edit mode (setValue present) renders the editor with the value', () => {
    const setValue = vi.fn()
    const { getByTestId, container } = render(
      <RichText field={{ value: 'x', setValue, 'data-quoin-field': 'd:b:body' }} />,
    )
    expect(getByTestId('rt-editor').getAttribute('data-value')).toBe('x')
    expect(getByTestId('rt-editor').getAttribute('data-field')).toBe('d:b:body')
    expect(container.querySelector('[data-quoin-richtext]')).toBeNull()
  })
})
