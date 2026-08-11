export { createEditorStore } from './store/editor'
export type {
  EditorState,
  EditorStore,
  DocState,
  FieldInput,
  SetValueOpts,
  CommandMeta,
} from './store/editor'

export { QuoinFieldProvider, useFieldContext } from './context/FieldContext'
export type { FieldContextValue, QuoinFieldProviderProps } from './context/FieldContext'

export { useField } from './hooks/useField'
export type { FieldReturn } from './hooks/useField'

export { defineInput, createInputRegistry } from './inputs/defineInput'
export type { InputDefinition, InputComponentProps, InputRegistry } from './inputs/defineInput'

export type { BlockProps, FieldValue, InferOptions } from './types'

// Canvas
export { CanvasFrame } from './canvas/CanvasFrame'
export type { CanvasFrameProps } from './canvas/CanvasFrame'
export { injectStyles } from './canvas/head'
export { BlockRenderer, UnknownBlock } from './canvas/BlockRenderer'
export type { BlockRendererProps } from './canvas/BlockRenderer'
export { BlockCanvas } from './canvas/BlockCanvas'
export type { BlockCanvasProps, BlockTypeOption } from './canvas/BlockCanvas'
export { useBlockList } from './canvas/useBlockList'
export type { BlockListApi } from './canvas/useBlockList'
export { moveBlock, insertBlock, removeBlock } from './canvas/block-ops'
export { ConfigIcon, CONFIG_ICONS } from './icons/ConfigIcon'
export type { ConfigIconProps, ConfigIconName } from './icons/ConfigIcon'
export type { BlockInstance, BlockComponent, BlockRegistry } from './canvas/types'

// Richtext
export { RichText } from './richtext/RichText'
export type { RichTextProps, RichTextField } from './richtext/RichText'
export { RichTextEditor } from './richtext/RichTextEditor'
export type { RichTextEditorProps } from './richtext/RichTextEditor'
export { richtextExtensions, richtextSchema } from './richtext/extensions'
export type { HeadingLevel, RichtextExtensionOpts } from './richtext/extensions'
export { docToMarkdown, htmlToMarkdown, markdownToDoc, markdownToHtml } from './richtext/markdown'
export { migrateRichtextHtml } from './richtext/migration'
export type { RichtextMigration } from './richtext/migration'
export { isAllowedHref, normalizeHref } from './richtext/link'
export { looksLikeMarkdown, sanitizePastedHtml } from './richtext/paste'
export {
  RICHTEXT_COMMANDS,
  TURN_INTO_COMMANDS,
  NODE_ACTIONS,
  filterCommands,
} from './richtext/commands'
export type { RichtextCommand, CommandGroup } from './richtext/commands'
