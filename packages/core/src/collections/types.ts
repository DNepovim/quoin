import type { FieldDef } from '../fields/types'

export type ContentFormat = 'json' | 'mdx'

interface BaseCollectionDef {
  label: string
  /** Base path; default `content/<collectionName>`. */
  path?: string
  format?: ContentFormat
  /** Document-per-locale storage when true. */
  i18n?: boolean
  fields: Record<string, FieldDef>
}

export interface SingleCollectionDef extends BaseCollectionDef {
  type: 'single'
}

export interface ListViewDef {
  columns?: string[]
  search?: string[]
  /** Field name; prefix with `-` for descending (e.g. `-date`). */
  sort?: string
}

export interface MultipleCollectionDef extends BaseCollectionDef {
  type: 'multiple'
  /** Which field the filename slug derives from. */
  slug: { from: string }
  list?: ListViewDef
}

export type CollectionDef = SingleCollectionDef | MultipleCollectionDef

/** Opaque at the core (React-free) level; refined by @quoin/react. */
export interface InputDef {
  name: string
  defaultValue?: unknown
}

export interface QuoinConfig {
  collections: Record<string, CollectionDef>
  inputs?: InputDef[]
  locales?: string[]
  defaultLocale?: string
}

export interface BlockConfig {
  name: string
  label: string
  category?: string
  /** Whether the block needs client hydration (gets a client:* directive). */
  interactive?: boolean
  options?: Record<string, FieldDef>
}

/** Typed identity helper for `quoin.config.ts`. */
export function defineConfig(config: QuoinConfig): QuoinConfig {
  return config
}

/** Typed identity helper for `block.config.ts`. */
export function defineBlockConfig(config: BlockConfig): BlockConfig {
  return config
}
