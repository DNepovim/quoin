import * as Popover from '@radix-ui/react-popover'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NodeMenu } from './NodeMenu'

afterEach(cleanup)

/** The menu is popover content, so it needs a root and an open trigger. */
const mount = (onRun = vi.fn()) =>
  render(
    <Popover.Root open>
      <Popover.Trigger>handle</Popover.Trigger>
      <NodeMenu onRun={onRun} />
    </Popover.Root>,
  )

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
    mount(onRun)
    fireEvent.mouseDown(screen.getByRole('menuitem', { name: 'Heading 2' }))
    expect(onRun).toHaveBeenCalledWith(expect.objectContaining({ id: 'heading2' }))
  })

  it('moves through the items with the arrow keys', () => {
    mount()
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' })
    expect(screen.getByRole('menuitem', { name: 'Heading 2' })).toHaveAttribute('tabindex', '0')
  })

  it('sizes to its content rather than scrolling', () => {
    // Capping the height made the actions sit below a scroll line, so the two
    // commands most worth reaching were the two least visible.
    mount()
    const menu = screen.getByRole('menu')
    expect(menu.style.maxHeight).toBe('')
    expect(menu.style.overflowY).toBe('')
  })

  it('shows the destructive command in the danger colour, icon included', () => {
    mount()
    const remove = screen.getByRole('menuitem', { name: 'Delete' })
    expect(remove).toHaveStyle({ color: '#b42318' })
    expect(remove.querySelector('span')).toHaveStyle({ color: '#b42318' })
  })

  it('leaves the other commands in the default colour', () => {
    mount()
    expect(screen.getByRole('menuitem', { name: 'Duplicate' })).not.toHaveStyle({
      color: '#b42318',
    })
  })
})
