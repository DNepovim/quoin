import type { ComponentType } from 'react'

/** A placed block in a blocks-field array. Matches @quoin/core's `blocks` schema. */
export interface BlockInstance {
  block: string
  id: string
  fields?: Record<string, unknown>
  options?: Record<string, unknown>
}

/** A user-authored block component (receives typed `options`).
 *  The registry is heterogeneous — each component has a different option shape —
 *  so this is the loose storage type (mirrors the InputDefinition<any> pattern).
 *  Individual components should be typed as ComponentType<BlockProps<TConfig>>.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type BlockComponent = ComponentType<{ options: any }>

/** Maps a block name to its component. */
export type BlockRegistry = Record<string, BlockComponent>
