import { useFieldContext } from '../context/FieldContext'
import type { SetValueOpts } from '../store/editor'
import { markdownToHtml } from './markdown'
import { RichTextEditor, type RichtextRestriction } from './RichTextEditor'

export interface RichTextField {
  value?: unknown
  setValue?: (value: unknown, opts?: SetValueOpts) => void
  placeholder?: unknown
  restrict?: unknown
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
  // Null on the public site, where there is no editor and no history.
  const ctx = useFieldContext()
  const markdown = typeof field.value === 'string' ? field.value : ''
  if (field.setValue) {
    return (
      <RichTextEditor
        value={markdown}
        onChange={field.setValue}
        fieldId={field['data-quoin-field']}
        placeholder={typeof field.placeholder === 'string' ? field.placeholder : undefined}
        restrict={(field.restrict as RichtextRestriction | undefined) ?? undefined}
        store={ctx?.store}
      />
    )
  }
  return <div data-quoin-richtext dangerouslySetInnerHTML={{ __html: markdownToHtml(markdown) }} />
}
