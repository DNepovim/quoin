// packages/admin/src/blocks/BlockOptionsSidebar.tsx
import type { BlockConfig } from '@quoin/core'
import type { BlockInstance } from '@quoin/react'
import type { ReactNode } from 'react'
import { Field } from '../form/Field'
import { cn } from '../lib/cn'

export interface BlockOptionsSidebarProps {
  blocks: BlockInstance[]
  configs: Record<string, BlockConfig>
  docKey: string
  blocksPath: string
  selectedIndex: number | null
  onSelect: (index: number) => void
}

export function BlockOptionsSidebar({
  blocks,
  configs,
  docKey,
  blocksPath,
  selectedIndex,
  onSelect,
}: BlockOptionsSidebarProps): ReactNode {
  const selected = selectedIndex === null ? undefined : blocks[selectedIndex]
  const options = selected ? configs[selected.block]?.options : undefined

  return (
    <aside data-block-sidebar className="border-border border-l pl-3 font-mono text-sm">
      <ul>
        {blocks.map((b, i) => (
          <li key={b.id}>
            <button
              type="button"
              data-block-select={i}
              aria-pressed={i === selectedIndex}
              className={cn(
                'border-border block w-full border-b px-2 py-1 text-left',
                i === selectedIndex && 'bg-muted',
              )}
              onClick={() => onSelect(i)}
            >
              {configs[b.block]?.label ?? b.block}
            </button>
          </li>
        ))}
      </ul>
      {selected === undefined || selectedIndex === null ? (
        <p className="text-muted mt-3">Select a block to edit its options.</p>
      ) : options && Object.keys(options).length > 0 ? (
        <div className="mt-3">
          {Object.entries(options).map(([name, def]) => (
            <Field
              key={name}
              name={`${blocksPath}.${selectedIndex}.options.${name}`}
              def={def}
              docKey={docKey}
            />
          ))}
        </div>
      ) : (
        <p className="text-muted mt-3">This block has no options.</p>
      )}
    </aside>
  )
}
