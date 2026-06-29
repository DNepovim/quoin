import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useEffect } from 'react'

export interface RichTextEditorProps {
  value: string
  onChange: (html: string) => void
  fieldId?: string
}

export function RichTextEditor({ value, onChange, fieldId }: RichTextEditorProps) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: value,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  })

  // Sync external value (e.g. store undo) into the editor, but never while the
  // user is typing (focused) — avoids clobbering the selection.
  useEffect(() => {
    if (!editor) return
    if (!editor.isFocused && editor.getHTML() !== value) {
      editor.commands.setContent(value, false)
    }
  }, [editor, value])

  return <EditorContent editor={editor} data-quoin-field={fieldId} />
}
