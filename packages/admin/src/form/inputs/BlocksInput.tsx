import { BlockCanvas, CanvasFrame, useBlockList } from '@quoin/react'
import type { BlockInstance } from '@quoin/react'
import { useState, type ReactNode } from 'react'
import { useBlockConfigs } from '../../blocks/BlockConfigContext'
import { BlockOptionsSidebar } from '../../blocks/BlockOptionsSidebar'
import { useBlockRegistry } from '../../blocks/BlockRegistryContext'
import { useCanvasStyles } from '../../blocks/CanvasStylesContext'
import { useEditorStore } from '../../store/AdminStoreContext'
import type { BuiltinInputProps } from './builtins'

function newInstance(block: string): BlockInstance {
  return { block, id: crypto.randomUUID(), fields: {}, options: {} }
}

export function BlocksInput({ def, docKey }: BuiltinInputProps): ReactNode {
  const store = useEditorStore()
  const registry = useBlockRegistry()
  const configs = useBlockConfigs()
  const styles = useCanvasStyles()
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const key = docKey ?? ''
  const path = def.name
  const { blocks, insert } = useBlockList(store, key, path)
  const names = Object.keys(registry)
  const first = names[0]

  return (
    <div data-blocks-input={def.name}>
      <div style={{ display: 'grid', gridTemplateColumns: '4fr 1fr', gap: '1rem' }}>
        <div style={{ height: '28rem' }}>
          <CanvasFrame styles={styles}>
            <BlockCanvas
              store={store}
              docKey={key}
              mode="edit"
              registry={registry}
              blocksPath={path}
              makeDefaultBlock={first ? () => newInstance(first) : undefined}
            />
          </CanvasFrame>
        </div>
        <BlockOptionsSidebar
          blocks={blocks}
          configs={configs}
          docKey={key}
          blocksPath={path}
          selectedIndex={selectedIndex}
          onSelect={setSelectedIndex}
        />
      </div>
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
