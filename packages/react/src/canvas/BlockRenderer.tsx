import { QuoinFieldProvider } from '../context/FieldContext'
import type { EditorStore } from '../store/editor'
import type { BlockInstance, BlockRegistry } from './types'

export interface BlockRendererProps {
  instance: BlockInstance
  index: number
  blocksPath: string
  registry: BlockRegistry
  store: EditorStore
  docKey: string
  mode: 'edit' | 'public'
}

export function UnknownBlock({ name }: { name: string }) {
  return <div data-quoin-unknown-block={name}>Unknown block: {name}</div>
}

export function BlockRenderer({
  instance,
  index,
  blocksPath,
  registry,
  store,
  docKey,
  mode,
}: BlockRendererProps) {
  const Component = registry[instance.block]
  if (!Component) return <UnknownBlock name={instance.block} />
  return (
    <QuoinFieldProvider
      mode={mode}
      store={store}
      docKey={docKey}
      blockId={instance.id}
      blockPath={`${blocksPath}.${index}.fields`}
    >
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      <Component options={(instance.options ?? {}) as any} />
    </QuoinFieldProvider>
  )
}
