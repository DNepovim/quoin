import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RICHTEXT_COMMANDS } from './commands'
import { SlashMenu } from './SlashMenu'

afterEach(cleanup)

const mount = (props: Partial<Parameters<typeof SlashMenu>[0]> = {}) =>
  render(
    <SlashMenu
      items={RICHTEXT_COMMANDS.slice(0, 3)}
      index={0}
      rect={{ left: 10, top: 20, bottom: 40 } as DOMRect}
      onSelect={vi.fn()}
      onHover={vi.fn()}
      {...props}
    />,
  )

describe('SlashMenu', () => {
  it('is a listbox with one option per command', () => {
    mount()
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    expect(screen.getAllByRole('option')).toHaveLength(3)
  })

  it('shows each command title', () => {
    mount()
    expect(screen.getByText('Text')).toBeInTheDocument()
    expect(screen.getByText('Heading 2')).toBeInTheDocument()
  })

  it('marks the highlighted option as selected', () => {
    mount({ index: 1 })
    const options = screen.getAllByRole('option')
    expect(options[0]).toHaveAttribute('aria-selected', 'false')
    expect(options[1]).toHaveAttribute('aria-selected', 'true')
  })

  it('points aria-activedescendant at the highlighted option', () => {
    // The caret never leaves the document, so the listbox is not focused —
    // activedescendant is what tells a screen reader which item is current.
    mount({ index: 1 })
    const listbox = screen.getByRole('listbox')
    const selected = screen.getAllByRole('option')[1]
    expect(listbox).toHaveAttribute('aria-activedescendant', selected?.id)
  })

  it('selects a command when it is clicked', () => {
    const onSelect = vi.fn()
    mount({ onSelect })
    fireEvent.click(screen.getAllByRole('option')[2]!)
    expect(onSelect).toHaveBeenCalledWith(2)
  })

  it('reports hover so the keyboard and pointer agree on the highlight', () => {
    const onHover = vi.fn()
    mount({ onHover })
    fireEvent.mouseEnter(screen.getAllByRole('option')[1]!)
    expect(onHover).toHaveBeenCalledWith(1)
  })

  it('stays open and explains itself when nothing matches', () => {
    // Closing here would leave the user unsure the menu is still listening.
    mount({ items: [] })
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    expect(screen.getByText(/no blocks found/i)).toBeInTheDocument()
    expect(screen.queryAllByRole('option')).toHaveLength(0)
  })

  it('positions itself against the caret rect', () => {
    mount({ rect: { left: 120, top: 200, bottom: 220 } as DOMRect })
    const menu = screen.getByRole('listbox')
    expect(menu).toHaveStyle({ position: 'fixed', left: '120px' })
  })

  describe('when the caret is near the bottom', () => {
    const original = window.innerHeight
    let restoreHeight: (() => void) | undefined

    beforeEach(() => {
      // jsdom reports every element as zero-height, so the measured height has
      // to be stubbed for the flip to be reachable at all.
      Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
        configurable: true,
        value: 300,
      })
      restoreHeight = () => Reflect.deleteProperty(HTMLElement.prototype, 'scrollHeight')
      window.innerHeight = 400
    })

    afterEach(() => {
      restoreHeight?.()
      window.innerHeight = original
    })

    it('flips above the caret rather than overflowing the frame', () => {
      mount({ rect: { left: 10, top: 340, bottom: 360 } as DOMRect })
      const menu = screen.getByRole('listbox')
      expect(menu.style.bottom).not.toBe('')
      expect(menu.style.top).toBe('')
    })

    it('caps its height so it scrolls instead of being clipped', () => {
      mount({ rect: { left: 10, top: 340, bottom: 360 } as DOMRect })
      expect(screen.getByRole('listbox').style.maxHeight).not.toBe('')
    })
  })
})
