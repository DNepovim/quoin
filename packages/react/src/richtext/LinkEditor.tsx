import { Check, Trash } from '@phosphor-icons/react'
import type { Editor } from '@tiptap/core'
import { useState } from 'react'
import { normalizeHref } from './link'

interface LinkEditorProps {
  editor: Editor
  onClose: () => void
}

const FIELD: React.CSSProperties = {
  border: 'none',
  outline: 'none',
  background: 'transparent',
  color: '#1a1a1a',
  font: 'inherit',
  fontSize: '0.875rem',
  padding: '0 0.5rem',
  width: '16rem',
}

const ACTION: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '1.75rem',
  height: '1.75rem',
  border: 'none',
  borderLeft: '1px solid #cccccc',
  background: '#ffffff',
  cursor: 'pointer',
  padding: 0,
}

/**
 * The link half of the selection bubble: a URL field with apply and remove.
 *
 * Not a modal — no focus trap and no backdrop, so the selection it acts on stays
 * visible while it is open.
 */
export function LinkEditor({ editor, onClose }: LinkEditorProps) {
  const existing = editor.isActive('link')
    ? ((editor.getAttributes('link').href as string | undefined) ?? '')
    : ''
  const [value, setValue] = useState(existing)
  const [error, setError] = useState<string | null>(null)

  const apply = () => {
    if (!value.trim()) return
    const href = normalizeHref(value)
    if (!href) {
      // Rejected by the protocol allowlist — javascript: first among them.
      setError('That link is not allowed. Use http, https, mailto, tel or a path.')
      return
    }
    // `extendMarkRange` so editing from a caret inside the link rewrites the
    // whole thing rather than splitting it.
    editor.chain().focus().extendMarkRange('link').setLink({ href }).run()
    onClose()
  }

  const remove = () => {
    editor.chain().focus().extendMarkRange('link').unsetLink().run()
    onClose()
  }

  return (
    <div style={{ display: 'flex', alignItems: 'stretch' }}>
      <input
        type="text"
        autoFocus
        aria-label="Link URL"
        aria-invalid={error ? true : undefined}
        placeholder="https://example.com"
        value={value}
        onChange={(event) => {
          setValue(event.target.value)
          setError(null)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            apply()
          } else if (event.key === 'Escape') {
            event.preventDefault()
            onClose()
          }
        }}
        style={FIELD}
      />
      <button type="button" aria-label="Apply link" onClick={apply} style={ACTION}>
        <Check size={16} />
      </button>
      {existing ? (
        <button
          type="button"
          aria-label="Remove link"
          onClick={remove}
          style={{ ...ACTION, color: '#b42318' }}
        >
          <Trash size={16} />
        </button>
      ) : null}
      {error ? (
        <span
          role="alert"
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            marginTop: '0.25rem',
            padding: '0.25rem 0.5rem',
            background: '#ffffff',
            border: '1px solid #b42318',
            color: '#b42318',
            fontSize: '0.75rem',
            whiteSpace: 'nowrap',
          }}
        >
          {error}
        </span>
      ) : null}
    </div>
  )
}
