import { BlockCanvas, useBlockList } from '@quoin/react'
import type { BlockInstance } from '@quoin/react'
import type { ReactNode } from 'react'
import { useBlockRegistry } from '../../blocks/BlockRegistryContext'
import { useEditorStore } from '../../store/AdminStoreContext'
import type { BuiltinInputProps } from './builtins'

function newInstance(block: string): BlockInstance {
  return { block, id: crypto.randomUUID(), fields: {}, options: {} }
}

export function BlocksInput({ def, docKey }: BuiltinInputProps): ReactNode {
  const store = useEditorStore()
  const registry = useBlockRegistry()
  const key = docKey ?? ''
  const path = def.name
  const { blocks, insert } = useBlockList(store, key, path)
  const names = Object.keys(registry)
  const first = names[0]

  return (
    <div data-blocks-input={def.name}>
      <BlockCanvas
        store={store}
        docKey={key}
        mode="edit"
        registry={registry}
        blocksPath={path}
        makeDefaultBlock={first ? () => newInstance(first) : undefined}
      />
      <div data-block-palette>
        {names.map((name) => (
          <button
            key={name}
            type="button"
            className="border-border bg-card border px-3 py-1 font-mono text-sm"
            onClick={() => insert(blocks.length, newInstance(name))}
          >
            Add {name}
          </button>
        ))}
      </div>
    </div>
  )
}
