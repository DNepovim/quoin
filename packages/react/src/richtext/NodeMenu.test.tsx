import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NodeMenu } from './NodeMenu'

afterEach(cleanup)

const rect = { left: 10, top: 20, bottom: 40 } as DOMRect

const mount = (props: Partial<Parameters<typeof NodeMenu>[0]> = {}) =>
  render(<NodeMenu rect={rect} onRun={vi.fn()} onClose={vi.fn()} {...props} />)

describe('NodeMenu', () => {
  it('offers the turn-into conversions', () => {
    mount()
    for (const label of [
      'Text',
      'Heading 2',
      'Heading 3',
      'Bullet list',
      'Numbered list',
      'Quote',
      'Code block',
    ]) {
      expect(screen.getByRole('menuitem', { name: label })).toBeInTheDocument()
    }
  })

  it('offers duplicate and delete', () => {
    mount()
    expect(screen.getByRole('menuitem', { name: 'Duplicate' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeInTheDocument()
  })

  it('does not offer divider or image', () => {
    // Those insert a new node; the node menu acts on the one already there.
    mount()
    expect(screen.queryByRole('menuitem', { name: 'Divider' })).toBeNull()
    expect(screen.queryByRole('menuitem', { name: 'Image' })).toBeNull()
  })

  it('labels the conversion section', () => {
    mount()
    expect(screen.getByText(/turn into/i)).toBeInTheDocument()
  })

  it('is a menu for assistive technology', () => {
    mount()
    expect(screen.getByRole('menu')).toBeInTheDocument()
  })

  it('runs the chosen command', () => {
    const onRun = vi.fn()
    mount({ onRun })
    fireEvent.click(screen.getByRole('menuitem', { name: 'Heading 2' }))
    expect(onRun).toHaveBeenCalledWith(expect.objectContaining({ id: 'heading2' }))
  })

  it('closes on Escape', () => {
    const onClose = vi.fn()
    mount({ onClose })
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })
    expect(onClose).toHaveBeenCalled()
  })

  it('moves through the items with the arrow keys', () => {
    mount()
    const menu = screen.getByRole('menu')
    fireEvent.keyDown(menu, { key: 'ArrowDown' })
    expect(screen.getByRole('menuitem', { name: 'Heading 2' })).toHaveAttribute('tabindex', '0')
  })

  it('positions itself against the handle', () => {
    mount()
    expect(screen.getByRole('menu')).toHaveStyle({ position: 'fixed' })
  })
})
