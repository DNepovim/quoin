import { EditorContent, useEditor } from '@tiptap/react'
import { useEffect } from 'react'
import { richtextExtensions } from './extensions'
import { docToMarkdown, markdownToJSON } from './markdown'

export interface RichTextEditorProps {
  value: string
  onChange: (markdown: string) => void
  fieldId?: string
}

export function RichTextEditor({ value, onChange, fieldId }: RichTextEditorProps) {
  const editor = useEditor({
    extensions: richtextExtensions(),
    content: markdownToJSON(value),
    onUpdate: ({ editor }) => onChange(docToMarkdown(editor.state.doc)),
  })

  // Sync external value (e.g. store undo) into the editor, but never while the
  // user is typing (focused) — avoids clobbering the selection.
  useEffect(() => {
    if (!editor) return
    if (!editor.isFocused && docToMarkdown(editor.state.doc) !== value) {
      editor.commands.setContent(markdownToJSON(value), false)
    }
  }, [editor, value])

  return <EditorContent editor={editor} data-quoin-field={fieldId} />
}
