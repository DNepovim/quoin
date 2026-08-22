import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BubbleToolbar } from './BubbleToolbar'

const chain = {
  focus: () => chain,
  toggleBold: () => chain,
  toggleItalic: () => chain,
  toggleStrike: () => chain,
  toggleBulletList: () => chain,
  toggleOrderedList: () => chain,
  toggleHeading: vi.fn(() => chain),
  run: vi.fn(),
}

const editor = {
  isActive: vi.fn<(name?: unknown, attrs?: unknown) => boolean>(() => false),
  can: vi.fn(() => ({ chain: () => ({ ...chain, run: () => true }) })),
  chain: vi.fn(() => chain),
  commands: { focus: vi.fn() },
  view: { dom: document.createElement('div') },
}

afterEach(cleanup)

beforeEach(() => {
  vi.clearAllMocks()
  editor.isActive.mockReturnValue(false)
})

const mount = (onLink = vi.fn(), opts?: Parameters<typeof BubbleToolbar>[0]['opts']) =>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  render(<BubbleToolbar editor={editor as any} opts={opts} onLink={onLink} />)

describe('BubbleToolbar', () => {
  it('renders the eight default controls in order', () => {
    mount()
    const labels = screen
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label'))
      .filter(Boolean)
    expect(labels).toEqual([
      'Heading 2',
      'Heading 3',
      'Bold',
      'Italic',
      'Strikethrough',
      'Bullet list',
      'Numbered list',
      'Link',
    ])
  })

  it('has no underline control', () => {
    // Spec D3 — underline has no Markdown representation.
    mount()
    expect(screen.queryByRole('button', { name: 'Underline' })).toBeNull()
  })

  it('is a toolbar for assistive technology', () => {
    mount()
    expect(screen.getByRole('toolbar')).toBeInTheDocument()
  })

  it('reflects the active mark with aria-pressed', () => {
    editor.isActive.mockImplementation((name: unknown) => name === 'bold')
    mount()
    expect(screen.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Italic' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('runs the command for a mark button', () => {
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'Bold' }))
    expect(chain.run).toHaveBeenCalled()
  })

  it('passes the level when toggling a heading', () => {
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'Heading 3' }))
    expect(chain.toggleHeading).toHaveBeenCalledWith({ level: 3 })
  })

  it('asks the host to open the link editor rather than running a command', () => {
    const onLink = vi.fn()
    mount(onLink)
    fireEvent.click(screen.getByRole('button', { name: 'Link' }))
    expect(onLink).toHaveBeenCalled()
    expect(chain.toggleHeading).not.toHaveBeenCalled()
  })

  it('offers only the marks the field allows', () => {
    // Filtered out rather than disabled, so the toolbar stays honest about what
    // the field can actually hold.
    mount(vi.fn(), { marks: ['bold', 'link'] })
    const labels = screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))
    expect(labels).toContain('Bold')
    expect(labels).toContain('Link')
    expect(labels).not.toContain('Italic')
    expect(labels).not.toContain('Strikethrough')
  })

  it('offers only the blocks the field allows', () => {
    mount(vi.fn(), { nodes: ['bulletList'] })
    const labels = screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))
    expect(labels).toContain('Bullet list')
    expect(labels).not.toContain('Heading 2')
    expect(labels).not.toContain('Numbered list')
  })

  it('drops every block control when the field is inline', () => {
    // One paragraph, so there is no block to convert to.
    mount(vi.fn(), { inline: true })
    const labels = screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))
    expect(labels).toEqual(['Bold', 'Italic', 'Strikethrough', 'Link'])
  })

  it('keeps exactly one button in the tab order', () => {
    // Roving tabindex: the toolbar is one tab stop, arrows move within it.
    mount()
    const buttons = screen.getAllByRole('button')
    expect(buttons.filter((b) => b.getAttribute('tabindex') === '0')).toHaveLength(1)
  })

  it('moves the roving focus with the arrow keys', () => {
    mount()
    const toolbar = screen.getByRole('toolbar')
    fireEvent.keyDown(toolbar, { key: 'ArrowRight' })
    expect(screen.getByRole('button', { name: 'Heading 3' })).toHaveAttribute('tabindex', '0')
    fireEvent.keyDown(toolbar, { key: 'ArrowLeft' })
    expect(screen.getByRole('button', { name: 'Heading 2' })).toHaveAttribute('tabindex', '0')
  })

  it('returns focus to the document on Escape', () => {
    mount()
    fireEvent.keyDown(screen.getByRole('toolbar'), { key: 'Escape' })
    expect(editor.commands.focus).toHaveBeenCalled()
  })
})
