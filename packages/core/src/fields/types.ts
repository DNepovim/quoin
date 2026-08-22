import type { ZodType } from 'zod'

/** Props shared by every field definition. */
export interface BaseFieldDef {
  label?: string
  required?: boolean
  description?: string
  placeholder?: string
  default?: unknown
  /** Optional extra Zod validation, intersected with the type's base schema. */
  validate?: ZodType
  /** Conditional visibility, evaluated against the whole document. */
  showIf?: (doc: Record<string, unknown>) => boolean
}

export interface StringFieldDef extends BaseFieldDef {
  type: 'text' | 'textarea' | 'code'
}

/** Marks a richtext field may use. Bounded by what Markdown can express. */
export type RichTextMark = 'bold' | 'italic' | 'strike' | 'code' | 'link'

/** Block types a richtext field may use, beyond the paragraph it always has. */
export type RichTextNode =
  'heading' | 'bulletList' | 'orderedList' | 'blockquote' | 'codeBlock' | 'horizontalRule' | 'image'

export interface RichTextFieldDef extends BaseFieldDef {
  type: 'richtext'
  /**
   * A single paragraph: Enter does not start a new block. For excerpts,
   * captions and subtitles, which want emphasis without becoming documents.
   */
  inline?: boolean
  /** Restricts the marks offered and allowed. Defaults to all of them. */
  marks?: RichTextMark[]
  /** Restricts the block types offered and allowed. Defaults to all of them. */
  nodes?: RichTextNode[]
}
export interface NumberFieldDef extends BaseFieldDef {
  type: 'number'
}
export interface BooleanFieldDef extends BaseFieldDef {
  type: 'boolean'
}
export interface DateFieldDef extends BaseFieldDef {
  type: 'date'
}
export interface SelectOption {
  value: string
  label: string
}
export interface SelectFieldDef extends BaseFieldDef {
  type: 'select' | 'multiselect'
  options: ReadonlyArray<string | SelectOption>
}
export interface MediaFieldDef extends BaseFieldDef {
  type: 'image' | 'file'
}
export interface LinkFieldDef extends BaseFieldDef {
  type: 'link'
}
export interface ColorFieldDef extends BaseFieldDef {
  type: 'color'
}
export interface ReferenceFieldDef extends BaseFieldDef {
  type: 'reference'
  collection: string
  multiple?: boolean
}
export interface ListFieldDef extends BaseFieldDef {
  type: 'list'
  of: FieldDef
}
export interface GroupFieldDef extends BaseFieldDef {
  type: 'group'
  fields: Record<string, FieldDef>
}
export interface JsonFieldDef extends BaseFieldDef {
  type: 'json'
}
export interface BlocksFieldDef extends BaseFieldDef {
  type: 'blocks'
}
/** A custom-input field referenced by its registered name. */
export interface CustomFieldDef extends BaseFieldDef {
  type: `custom:${string}`
}

export type FieldDef =
  | StringFieldDef
  | RichTextFieldDef
  | NumberFieldDef
  | BooleanFieldDef
  | DateFieldDef
  | SelectFieldDef
  | MediaFieldDef
  | LinkFieldDef
  | ColorFieldDef
  | ReferenceFieldDef
  | ListFieldDef
  | GroupFieldDef
  | JsonFieldDef
  | BlocksFieldDef
  | CustomFieldDef
