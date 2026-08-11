import { createEditorStore, type EditorStore } from '@quoin/react'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminStoreProvider } from './AdminStoreContext'
import { HistoryShortcuts } from './useHistoryShortcuts'

let store: EditorStore
let undo: ReturnType<typeof vi.fn>
let redo: ReturnType<typeof vi.fn>

function mount(children?: ReactNode) {
  return render(
    <AdminStoreProvider store={store}>
      <HistoryShortcuts />
      {children}
    </AdminStoreProvider>,
  )
}

/** A keydown as the browser delivers it, from `target`'s own document. */
function press(
  target: Element | Document,
  key: string,
  mods: { meta?: boolean; ctrl?: boolean; shift?: boolean } = {},
) {
  const event = new KeyboardEvent('keydown', {
    key,
    metaKey: mods.meta ?? false,
    ctrlKey: mods.ctrl ?? false,
    shiftKey: mods.shift ?? false,
    bubbles: true,
    cancelable: true,
  })
  target.dispatchEvent(event)
  return event
}

beforeEach(() => {
  store = createEditorStore()
  undo = vi.fn()
  redo = vi.fn()
  store.setState({ undo, redo })
})

describe('useHistoryShortcuts', () => {
  it('undoes on Cmd+Z and Ctrl+Z', () => {
    mount()
    press(document, 'z', { meta: true })
    press(document, 'z', { ctrl: true })
    expect(undo).toHaveBeenCalledTimes(2)
    expect(redo).not.toHaveBeenCalled()
  })

  it('redoes on Cmd+Shift+Z and Ctrl+Y', () => {
    mount()
    press(document, 'z', { meta: true, shift: true })
    press(document, 'y', { ctrl: true })
    expect(redo).toHaveBeenCalledTimes(2)
    expect(undo).not.toHaveBeenCalled()
  })

  it('ignores the key without a modifier', () => {
    mount()
    press(document, 'z')
    expect(undo).not.toHaveBeenCalled()
  })

  it('preventDefaults so the browser does not also undo', () => {
    mount()
    const event = press(document, 'z', { meta: true })
    expect(event.defaultPrevented).toBe(true)
  })

  it('leaves the keys alone when a field is focused', () => {
    // A focused editor owns its own undo — the richtext editor binds these keys
    // itself, so handling them here too would undo twice per press.
    const { getByTestId } = mount(
      <>
        <input data-testid="input" />
        <textarea data-testid="textarea" />
        <div data-testid="ce" contentEditable suppressContentEditableWarning />
      </>,
    )
    for (const id of ['input', 'textarea', 'ce']) {
      press(getByTestId(id), 'z', { meta: true })
    }
    expect(undo).not.toHaveBeenCalled()
  })

  it('handles a keydown raised inside the canvas iframe', () => {
    // The canvas is an iframe, and a keydown inside it never bubbles to the
    // outer document. Without this, clicking a block and pressing Cmd+Z does
    // nothing at all.
    const frame = document.createElement('iframe')
    frame.setAttribute('data-quoin-canvas', '')
    document.body.appendChild(frame)
    mount()

    const inner = frame.contentDocument
    expect(inner).toBeTruthy()
    press(inner!, 'z', { meta: true })
    expect(undo).toHaveBeenCalledTimes(1)

    frame.remove()
  })

  it('stops listening once unmounted', () => {
    const { unmount } = mount()
    unmount()
    press(document, 'z', { meta: true })
    expect(undo).not.toHaveBeenCalled()
  })
})
