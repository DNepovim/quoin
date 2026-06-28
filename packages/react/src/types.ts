import type { BlockConfig, FieldDef } from '@quoin/core'

/** Map a field definition to the TS type of its stored value (common cases). */
export type FieldValue<F extends FieldDef> = F extends { type: 'number' }
  ? number
  : F extends { type: 'boolean' }
    ? boolean
    : F extends { type: 'image' | 'file' }
      ? { src: string; alt?: string; width?: number; height?: number }
      : F extends { type: 'link' }
        ? { href: string; label?: string }
        : F extends { type: 'reference'; multiple: true }
          ? string[]
          : string

/** Map a block config's `options` to a typed props object. */
export type InferOptions<TConfig extends BlockConfig> = TConfig['options'] extends infer O
  ? O extends Record<string, FieldDef>
    ? { [K in keyof O]: FieldValue<O[K]> }
    : Record<string, never>
  : Record<string, never>

/** Props a block component receives. */
export interface BlockProps<TConfig extends BlockConfig = BlockConfig> {
  options: InferOptions<TConfig>
}
