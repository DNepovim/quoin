import type { ComponentType } from 'react'
import type { BlockProps } from '../types'

/** A placed block in a blocks-field array. Matches @quoin/core's `blocks` schema. */
export interface BlockInstance {
  block: string
  id: string
  fields?: Record<string, unknown>
  options?: Record<string, unknown>
}

/** A user-authored block component (receives typed `options`). */
export type BlockComponent = ComponentType<BlockProps>

/** Maps a block name to its component. */
export type BlockRegistry = Record<string, BlockComponent>
