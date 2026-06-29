import type { BlockInstance } from './types'

export function moveBlock(blocks: BlockInstance[], from: number, to: number): BlockInstance[] {
  const next = blocks.slice()
  const [item] = next.splice(from, 1)
  if (item !== undefined) next.splice(to, 0, item)
  return next
}

export function insertBlock(
  blocks: BlockInstance[],
  index: number,
  instance: BlockInstance,
): BlockInstance[] {
  const next = blocks.slice()
  next.splice(index, 0, instance)
  return next
}

export function removeBlock(blocks: BlockInstance[], index: number): BlockInstance[] {
  const next = blocks.slice()
  next.splice(index, 1)
  return next
}
