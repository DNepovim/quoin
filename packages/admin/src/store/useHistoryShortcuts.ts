import { useEffect } from 'react'
import { useEditorStore } from './AdminStoreContext'

const CANVAS_IFRAME = 'iframe[data-quoin-canvas]'

/** Whether the event came from something that owns its own undo stack. */
function ownsUndo(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el || typeof el.tagName !== 'string') return false
  const tag = el.tagName.toLowerCase()
  if (tag === 'input' || tag === 'textarea') return true
  if (el.isContentEditable === true) return true
  // `isContentEditable` is the direct check, but jsdom does not implement it —
  // and walking up also catches a target nested inside the editable host, which
  // is where keydown actually lands in a rich text editor.
  return el.closest?.('[contenteditable]:not([contenteditable="false"])') != null
}

/**
 * Binds undo/redo to the store, across every document the admin renders into.
 *
 * The store owns history for the whole editor, so these keys have to reach it
 * from wherever focus happens to be.
 */
function useHistoryShortcuts(): void {
  const store = useEditorStore()

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.metaKey && !event.ctrlKey) return
      const key = event.key.toLowerCase()
      const undo = key === 'z' && !event.shiftKey
      const redo = (key === 'z' && event.shiftKey) || key === 'y'
      if (!undo && !redo) return

      // A focused field owns these keys — the richtext editor binds them itself,
      // and handling them here as well would undo twice per press.
      if (ownsUndo(event.target)) return

      event.preventDefault()
      if (undo) store.getState().undo()
      else store.getState().redo()
    }

    const listening = new Set<Document>()
    const watched = new WeakSet<HTMLIFrameElement>()

    const attach = (doc: Document | null | undefined) => {
      if (!doc || listening.has(doc)) return
      listening.add(doc)
      doc.addEventListener('keydown', onKeyDown)
    }

    // The canvas renders into an iframe, and a keydown inside it never bubbles
    // to the outer document — so the outer listener alone would silently do
    // nothing whenever focus sits on a block. Frames mount and remount as the
    // canvas re-renders, and a frame's contentDocument is replaced on load.
    const scan = () => {
      for (const frame of document.querySelectorAll<HTMLIFrameElement>(CANVAS_IFRAME)) {
        attach(frame.contentDocument)
        if (!watched.has(frame)) {
          watched.add(frame)
          frame.addEventListener('load', scan)
        }
      }
    }

    attach(document)
    scan()

    const observer = new MutationObserver(scan)
    observer.observe(document.body, { childList: true, subtree: true })

    return () => {
      observer.disconnect()
      for (const doc of listening) doc.removeEventListener('keydown', onKeyDown)
    }
  }, [store])
}

/**
 * Mounts the editor's undo/redo shortcuts. Renders nothing; must sit inside
 * `AdminStoreProvider`.
 */
export function HistoryShortcuts(): null {
  useHistoryShortcuts()
  return null
}
