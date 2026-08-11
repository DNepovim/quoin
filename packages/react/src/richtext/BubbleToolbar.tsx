import {
  Link as LinkIcon,
  ListBullets,
  ListNumbers,
  TextB,
  TextHThree,
  TextHTwo,
  TextItalic,
  TextStrikethrough,
} from '@phosphor-icons/react'
import type { Editor } from '@tiptap/core'
import { useRef, useState, type ReactNode } from 'react'

interface BubbleToolbarProps {
  editor: Editor
  /** Opens the link editor; the toolbar does not run a command for links. */
  onLink: () => void
}

interface Control {
  label: string
  icon: ReactNode
  /** Mark or node name for the active check. */
  active: string
  activeAttrs?: Record<string, unknown>
  run: (editor: Editor) => void
}

const ICON = 16

/**
 * Heading levels are 2 and 3, not 1 and 2: a document's H1 is normally the
 * entry's `title` field, so body copy emitting another H1 breaks the outline.
 */
const CONTROLS: Control[] = [
  {
    label: 'Heading 2',
    icon: <TextHTwo size={ICON} />,
    active: 'heading',
    activeAttrs: { level: 2 },
    run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run(),
  },
  {
    label: 'Heading 3',
    icon: <TextHThree size={ICON} />,
    active: 'heading',
    activeAttrs: { level: 3 },
    run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run(),
  },
  {
    label: 'Bold',
    icon: <TextB size={ICON} />,
    active: 'bold',
    run: (e) => e.chain().focus().toggleBold().run(),
  },
  {
    label: 'Italic',
    icon: <TextItalic size={ICON} />,
    active: 'italic',
    run: (e) => e.chain().focus().toggleItalic().run(),
  },
  {
    label: 'Strikethrough',
    icon: <TextStrikethrough size={ICON} />,
    active: 'strike',
    run: (e) => e.chain().focus().toggleStrike().run(),
  },
  {
    label: 'Bullet list',
    icon: <ListBullets size={ICON} />,
    active: 'bulletList',
    run: (e) => e.chain().focus().toggleBulletList().run(),
  },
  {
    label: 'Numbered list',
    icon: <ListNumbers size={ICON} />,
    active: 'orderedList',
    run: (e) => e.chain().focus().toggleOrderedList().run(),
  },
]

const LINK_INDEX = CONTROLS.length

// Literal token values: the toolbar also renders inside the canvas iframe, where
// the admin's Tailwind classes and CSS variables do not reach.
const BUTTON_BASE: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '1.75rem',
  height: '1.75rem',
  border: 'none',
  borderRight: '1px solid #cccccc',
  background: '#ffffff',
  color: '#1a1a1a',
  cursor: 'pointer',
  padding: 0,
}

export function BubbleToolbar({ editor, onLink }: BubbleToolbarProps) {
  const [focused, setFocused] = useState(0)
  const ref = useRef<HTMLDivElement>(null)

  const count = CONTROLS.length + 1

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      // Hand the caret back without collapsing the selection.
      editor.commands.focus()
      return
    }
    const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!delta) return
    event.preventDefault()
    const next = (focused + delta + count) % count
    setFocused(next)
    ref.current?.querySelectorAll('button')[next]?.focus()
  }

  const button = (
    index: number,
    label: string,
    icon: ReactNode,
    pressed: boolean,
    run: () => void,
  ) => (
    <button
      key={label}
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      // Roving tabindex: the toolbar is a single tab stop; arrows move inside it.
      tabIndex={index === focused ? 0 : -1}
      onClick={run}
      onFocus={() => setFocused(index)}
      style={{
        ...BUTTON_BASE,
        background: pressed ? '#eef2ec' : '#ffffff',
        borderRight: index === count - 1 ? 'none' : BUTTON_BASE.borderRight,
      }}
    >
      {icon}
    </button>
  )

  return (
    <div
      ref={ref}
      role="toolbar"
      aria-label="Text formatting"
      onKeyDown={onKeyDown}
      style={{ display: 'flex', alignItems: 'stretch' }}
    >
      {CONTROLS.map((control, index) =>
        button(
          index,
          control.label,
          control.icon,
          editor.isActive(control.active, control.activeAttrs),
          () => control.run(editor),
        ),
      )}
      {button(LINK_INDEX, 'Link', <LinkIcon size={ICON} />, editor.isActive('link'), onLink)}
    </div>
  )
}
