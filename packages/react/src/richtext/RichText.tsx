import { markdownToHtml } from './markdown'
import { RichTextEditor } from './RichTextEditor'

export interface RichTextField {
  value?: unknown
  setValue?: (value: unknown) => void
  'data-quoin-field'?: string
}

export interface RichTextProps {
  field: RichTextField
}

/**
 * Renders a richtext field: a Tiptap editor in edit mode, the stored Markdown
 * rendered to HTML on the public site.
 *
 * The public branch uses `dangerouslySetInnerHTML`, but the HTML is produced by
 * `markdownToHtml`, which routes everything through the bounded schema — so
 * anything the schema does not model (raw HTML included) never reaches the page.
 */
export function RichText({ field }: RichTextProps) {
  const markdown = typeof field.value === 'string' ? field.value : ''
  if (field.setValue) {
    return (
      <RichTextEditor
        value={markdown}
        onChange={field.setValue}
        fieldId={field['data-quoin-field']}
      />
    )
  }
  return <div data-quoin-richtext dangerouslySetInnerHTML={{ __html: markdownToHtml(markdown) }} />
}
