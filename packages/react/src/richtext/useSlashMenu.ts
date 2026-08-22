import { useRef, useState } from 'react'
import type { RichtextExtensionOpts } from './extensions'
import { slashSuggestion, type SlashBridge, type SlashSession } from './slash'

/**
 * Bridges the ProseMirror suggestion plugin to React state.
 *
 * The plugin drives the query and the caret; React owns which item is
 * highlighted. Both a ref and state are kept: the ref is what the plugin's
 * synchronous `onKeyDown` reads, and the state is what renders.
 */
export function useSlashMenu(opts?: RichtextExtensionOpts) {
  const [session, setSession] = useState<SlashSession | null>(null)
  const [index, setIndex] = useState(0)

  const sessionRef = useRef<SlashSession | null>(null)
  const indexRef = useRef(0)
  // Escape leaves the literal "/" in the document, so the suggestion plugin is
  // still active and keeps sending updates. This keeps the menu shut until the
  // plugin ends the session for real.
  const dismissedRef = useRef(false)

  const setIndexBoth = (next: number) => {
    indexRef.current = next
    setIndex(next)
  }

  const store = (next: SlashSession | null) => {
    sessionRef.current = next
    setSession(next)
  }

  const move = (delta: number) => {
    const items = sessionRef.current?.items ?? []
    if (items.length === 0) return
    setIndexBoth((indexRef.current + delta + items.length) % items.length)
  }

  const bridge = useRef<SlashBridge>({
    onStart: () => {},
    onUpdate: () => {},
    onExit: () => {},
    onKeyDown: () => false,
  })

  bridge.current = {
    onStart: (next) => {
      dismissedRef.current = false
      setIndexBoth(0)
      store(next)
    },

    onUpdate: (next) => {
      if (dismissedRef.current) return
      // The list shrinks as the query narrows; keep the highlight inside it.
      setIndexBoth(Math.min(indexRef.current, Math.max(next.items.length - 1, 0)))
      store(next)
    },

    onExit: () => {
      dismissedRef.current = false
      store(null)
    },

    onKeyDown: (event) => {
      const current = sessionRef.current
      if (!current || dismissedRef.current) return false

      if (event.key === 'ArrowDown') {
        move(1)
        return true
      }
      if (event.key === 'ArrowUp') {
        move(-1)
        return true
      }
      if (event.key === 'Enter') {
        const item = current.items[indexRef.current]
        // Nothing to run — let Enter insert a line as it normally would.
        if (!item) return false
        current.command(item)
        return true
      }
      if (event.key === 'Escape') {
        dismissedRef.current = true
        store(null)
        return true
      }
      return false
    },
  }

  const [extension] = useState(() => slashSuggestion(bridge, opts))

  return {
    session,
    index,
    extension,
    bridge,
    select: (i: number) => {
      const current = sessionRef.current
      const item = current?.items[i]
      if (current && item) current.command(item)
    },
    hover: setIndexBoth,
  }
}
