import { RichTextEditor } from './RichTextEditor'

export interface RichTextField {
  value?: unknown
  setValue?: (value: unknown) => void
  'data-quoin-field'?: string
}

export interface RichTextProps {
  field: RichTextField
}

/** Renders a richtext field: a Tiptap editor in edit mode, stored HTML on the public site. */
export function RichText({ field }: RichTextProps) {
  const html = typeof field.value === 'string' ? field.value : ''
  if (field.setValue) {
    return (
      <RichTextEditor value={html} onChange={field.setValue} fieldId={field['data-quoin-field']} />
    )
  }
  return <div data-quoin-richtext dangerouslySetInnerHTML={{ __html: html }} />
}
