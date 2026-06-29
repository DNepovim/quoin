import { useStore } from 'zustand'
import type { EditorStore } from '../store/editor'
import { insertBlock, moveBlock, removeBlock } from './block-ops'
import type { BlockInstance } from './types'

export interface BlockListApi {
  blocks: BlockInstance[]
  move: (from: number, to: number) => void
  insert: (index: number, instance: BlockInstance) => void
  remove: (index: number) => void
}

const EMPTY: BlockInstance[] = []

export function useBlockList(store: EditorStore, docKey: string, path: string): BlockListApi {
  const blocks = useStore(
    store,
    (s) => (s.getValue(docKey, path) as BlockInstance[] | undefined) ?? EMPTY,
  )
  const write = (next: BlockInstance[]) => store.getState().setValue(docKey, path, next)
  return {
    blocks,
    move: (from, to) => write(moveBlock(blocks, from, to)),
    insert: (index, instance) => write(insertBlock(blocks, index, instance)),
    remove: (index) => write(removeBlock(blocks, index)),
  }
}
