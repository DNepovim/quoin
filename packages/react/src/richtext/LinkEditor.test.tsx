import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LinkEditor } from './LinkEditor'

const chain = {
  focus: () => chain,
  extendMarkRange: vi.fn(() => chain),
  setLink: vi.fn(() => chain),
  unsetLink: vi.fn(() => chain),
  run: vi.fn(),
}

const editor = {
  chain: () => chain,
  isActive: vi.fn(() => false),
  getAttributes: vi.fn(() => ({}) as Record<string, unknown>),
}

afterEach(cleanup)
beforeEach(() => {
  vi.clearAllMocks()
  editor.isActive.mockReturnValue(false)
  editor.getAttributes.mockReturnValue({})
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mount = (onClose = vi.fn()) => render(<LinkEditor editor={editor as any} onClose={onClose} />)

const type = (value: string) =>
  fireEvent.change(screen.getByRole('textbox', { name: /link/i }), { target: { value } })

const submit = () =>
  fireEvent.keyDown(screen.getByRole('textbox', { name: /link/i }), { key: 'Enter' })

describe('LinkEditor', () => {
  it('starts empty when there is no link at the selection', () => {
    mount()
    expect(screen.getByRole('textbox', { name: /link/i })).toHaveValue('')
  })

  it('prefills the existing href when editing a link', () => {
    editor.isActive.mockReturnValue(true)
    editor.getAttributes.mockReturnValue({ href: 'https://example.com' })
    mount()
    expect(screen.getByRole('textbox', { name: /link/i })).toHaveValue('https://example.com')
  })

  it('applies the link on Enter and closes', () => {
    const onClose = vi.fn()
    mount(onClose)
    type('https://example.com')
    submit()
    expect(chain.setLink).toHaveBeenCalledWith({ href: 'https://example.com' })
    expect(chain.run).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('extends the mark range so editing updates the whole link', () => {
    mount()
    type('https://example.com')
    submit()
    expect(chain.extendMarkRange).toHaveBeenCalledWith('link')
  })

  it('adds https:// to a bare domain', () => {
    mount()
    type('example.com')
    submit()
    expect(chain.setLink).toHaveBeenCalledWith({ href: 'https://example.com' })
  })

  it('refuses a javascript: URL and says so', () => {
    const onClose = vi.fn()
    mount(onClose)
    type('javascript:alert(1)')
    submit()
    expect(chain.setLink).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toBeInTheDocument()
  })

  it('closes without applying on Escape', () => {
    const onClose = vi.fn()
    mount(onClose)
    type('https://example.com')
    fireEvent.keyDown(screen.getByRole('textbox', { name: /link/i }), { key: 'Escape' })
    expect(chain.setLink).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('offers Remove only when a link is present', () => {
    mount()
    expect(screen.queryByRole('button', { name: 'Remove link' })).toBeNull()

    cleanup()
    editor.isActive.mockReturnValue(true)
    editor.getAttributes.mockReturnValue({ href: 'https://example.com' })
    mount()
    expect(screen.getByRole('button', { name: 'Remove link' })).toBeInTheDocument()
  })

  it('removes the link and closes', () => {
    editor.isActive.mockReturnValue(true)
    editor.getAttributes.mockReturnValue({ href: 'https://example.com' })
    const onClose = vi.fn()
    mount(onClose)
    fireEvent.click(screen.getByRole('button', { name: 'Remove link' }))
    expect(chain.unsetLink).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('does not apply an empty value', () => {
    mount()
    submit()
    expect(chain.setLink).not.toHaveBeenCalled()
  })
})
