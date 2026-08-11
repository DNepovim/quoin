import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { RICHTEXT_COMMANDS } from './commands'
import type { SlashSession } from './slash'
import { useSlashMenu } from './useSlashMenu'

const session = (overrides: Partial<SlashSession> = {}): SlashSession => ({
  items: RICHTEXT_COMMANDS.slice(0, 3),
  rect: { left: 0, top: 0, bottom: 10 } as DOMRect,
  command: vi.fn(),
  ...overrides,
})

const key = (k: string) => new KeyboardEvent('keydown', { key: k })

function open(hook: ReturnType<typeof renderHook<ReturnType<typeof useSlashMenu>, unknown>>) {
  const s = session()
  act(() => hook.result.current.bridge.current.onStart(s))
  return s
}

describe('useSlashMenu', () => {
  it('starts closed', () => {
    const hook = renderHook(() => useSlashMenu())
    expect(hook.result.current.session).toBeNull()
  })

  it('opens with the first item highlighted', () => {
    // Enter picks the first option by default.
    const hook = renderHook(() => useSlashMenu())
    open(hook)
    expect(hook.result.current.session).not.toBeNull()
    expect(hook.result.current.index).toBe(0)
  })

  it('moves the highlight with the arrow keys', () => {
    const hook = renderHook(() => useSlashMenu())
    open(hook)
    act(() => {
      hook.result.current.bridge.current.onKeyDown(key('ArrowDown'))
    })
    expect(hook.result.current.index).toBe(1)
    act(() => {
      hook.result.current.bridge.current.onKeyDown(key('ArrowUp'))
    })
    expect(hook.result.current.index).toBe(0)
  })

  it('wraps around at both ends', () => {
    const hook = renderHook(() => useSlashMenu())
    open(hook)
    act(() => {
      hook.result.current.bridge.current.onKeyDown(key('ArrowUp'))
    })
    expect(hook.result.current.index).toBe(2)
    act(() => {
      hook.result.current.bridge.current.onKeyDown(key('ArrowDown'))
    })
    expect(hook.result.current.index).toBe(0)
  })

  it('applies the highlighted command on Enter', () => {
    const hook = renderHook(() => useSlashMenu())
    const s = open(hook)
    act(() => {
      hook.result.current.bridge.current.onKeyDown(key('ArrowDown'))
      hook.result.current.bridge.current.onKeyDown(key('Enter'))
    })
    expect(s.command).toHaveBeenCalledWith(RICHTEXT_COMMANDS[1])
  })

  it('claims the arrow and Enter keys so the editor does not also act on them', () => {
    const hook = renderHook(() => useSlashMenu())
    open(hook)
    expect(hook.result.current.bridge.current.onKeyDown(key('ArrowDown'))).toBe(true)
    expect(hook.result.current.bridge.current.onKeyDown(key('Enter'))).toBe(true)
  })

  it('leaves Enter alone when nothing matched', () => {
    // With no command to run, Enter should insert a line as it normally would.
    const hook = renderHook(() => useSlashMenu())
    act(() => hook.result.current.bridge.current.onStart(session({ items: [] })))
    expect(hook.result.current.bridge.current.onKeyDown(key('Enter'))).toBe(false)
  })

  it('closes on Escape and stays closed while typing continues', () => {
    // Escape leaves the literal "/" in the document; the menu must not spring
    // back open on the next keystroke.
    const hook = renderHook(() => useSlashMenu())
    open(hook)
    act(() => {
      hook.result.current.bridge.current.onKeyDown(key('Escape'))
    })
    expect(hook.result.current.session).toBeNull()

    act(() => hook.result.current.bridge.current.onUpdate(session()))
    expect(hook.result.current.session).toBeNull()
  })

  it('reopens after the suggestion ends and a new one starts', () => {
    const hook = renderHook(() => useSlashMenu())
    open(hook)
    act(() => {
      hook.result.current.bridge.current.onKeyDown(key('Escape'))
    })
    act(() => hook.result.current.bridge.current.onExit())
    open(hook)
    expect(hook.result.current.session).not.toBeNull()
  })

  it('keeps the highlight in range when the list shrinks', () => {
    const hook = renderHook(() => useSlashMenu())
    open(hook)
    act(() => {
      hook.result.current.bridge.current.onKeyDown(key('ArrowDown'))
      hook.result.current.bridge.current.onKeyDown(key('ArrowDown'))
    })
    expect(hook.result.current.index).toBe(2)
    act(() =>
      hook.result.current.bridge.current.onUpdate(session({ items: [RICHTEXT_COMMANDS[0]!] })),
    )
    expect(hook.result.current.index).toBe(0)
  })

  it('closes when the suggestion exits', () => {
    const hook = renderHook(() => useSlashMenu())
    open(hook)
    act(() => hook.result.current.bridge.current.onExit())
    expect(hook.result.current.session).toBeNull()
  })

  it('ignores other keys', () => {
    const hook = renderHook(() => useSlashMenu())
    open(hook)
    expect(hook.result.current.bridge.current.onKeyDown(key('a'))).toBe(false)
  })
})
