import { BlockCanvas, CanvasFrame, useBlockList } from '@quoin/react'
import type { BlockInstance } from '@quoin/react'
import { useState, type ReactNode } from 'react'
import { useBlockConfigs } from '../../blocks/BlockConfigContext'
import { BlockOptionsSidebar } from '../../blocks/BlockOptionsSidebar'
import { useBlockRegistry } from '../../blocks/BlockRegistryContext'
import { BrowserChrome } from '../../blocks/BrowserChrome'
import { useCanvasStyles } from '../../blocks/CanvasStylesContext'
import { useEditorStore } from '../../store/AdminStoreContext'
import type { BuiltinInputProps } from './builtins'

/** The document's route, as the address bar shows it: `collection/slug` is already a path. */
function docPath(docKey: string): string {
  return `/${docKey}`
}

function newInstance(block: string): BlockInstance {
  return { block, id: crypto.randomUUID(), fields: {}, options: {} }
}

export function BlocksInput({ def, docKey }: BuiltinInputProps): ReactNode {
  const store = useEditorStore()
  const registry = useBlockRegistry()
  const configs = useBlockConfigs()
  const styles = useCanvasStyles()
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const key = docKey ?? ''
  const path = def.name
  const { blocks } = useBlockList(store, key, path)
  const types = Object.keys(registry).map((name) => ({
    name,
    label: configs[name]?.label ?? name,
    icon: configs[name]?.icon,
  }))

  return (
    <div data-blocks-input={def.name}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: sidebarCollapsed ? '1fr auto' : '4fr 1fr',
          gap: '1rem',
        }}
      >
        {/* no fixed height: the frame sizes itself to the blocks, and the page scrolls */}
        <div>
          <BrowserChrome path={docPath(key)}>
            <CanvasFrame styles={styles}>
              <BlockCanvas
                store={store}
                docKey={key}
                mode="edit"
                registry={registry}
                blocksPath={path}
                makeBlock={newInstance}
                blockTypes={types}
                selectedIndex={selectedIndex}
                onSelect={setSelectedIndex}
              />
            </CanvasFrame>
          </BrowserChrome>
        </div>
        <BlockOptionsSidebar
          blocks={blocks}
          configs={configs}
          docKey={key}
          blocksPath={path}
          selectedIndex={selectedIndex}
          onSelect={setSelectedIndex}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((x) => !x)}
        />
      </div>
    </div>
  )
}
