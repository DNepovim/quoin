// Fields
export type {
  BaseFieldDef,
  FieldDef,
  StringFieldDef,
  RichTextFieldDef,
  RichTextMark,
  RichTextNode,
  NumberFieldDef,
  BooleanFieldDef,
  DateFieldDef,
  SelectFieldDef,
  SelectOption,
  MediaFieldDef,
  LinkFieldDef,
  ColorFieldDef,
  ReferenceFieldDef,
  ListFieldDef,
  GroupFieldDef,
  JsonFieldDef,
  BlocksFieldDef,
  CustomFieldDef,
} from './fields/types'
export { buildFieldSchema } from './fields/schema'
export { fieldPlaceholder, type PlaceholderSource } from './fields/placeholder'

// Collections & config
export type {
  ContentFormat,
  SingleCollectionDef,
  MultipleCollectionDef,
  CollectionDef,
  ListViewDef,
  InputDef,
  QuoinConfig,
  BlockConfig,
} from './collections/types'
export { defineConfig, defineBlockConfig } from './collections/types'
export { resolveContentPath, type PathOpts } from './collections/path'

// Validation
export { validateDocument, type ValidationResult, type FieldError } from './validate'

// Content
export {
  serializeDocument,
  parseDocument,
  type DocumentData,
  type SerializeOpts,
} from './content/serialize'

// Adapter & auth
export type { ChangeOp, Changeset, CommitResult, Adapter, AuthProvider } from './adapter/types'
export { createMemoryAdapter } from './adapter/memory'
