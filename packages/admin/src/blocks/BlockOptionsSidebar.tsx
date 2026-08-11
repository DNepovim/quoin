// packages/admin/src/blocks/BlockOptionsSidebar.tsx
import { ArrowLineLeft, ArrowLineRight, CaretRight } from '@phosphor-icons/react'
import type { BlockConfig } from '@quoin/core'
import { ConfigIcon } from '@quoin/react'
import type { BlockInstance } from '@quoin/react'
import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'
import { Field } from '../form/Field'
import { cn } from '../lib/cn'

/** Matches the app sidebar's collapse easing so the admin's motion reads as one system. */
const PANEL_TRANSITION = { duration: 0.2, ease: 'easeInOut' } as const
const CARET_TRANSITION = { duration: 0.15, ease: 'easeInOut' } as const

export interface BlockOptionsSidebarProps {
  blocks: BlockInstance[]
  configs: Record<string, BlockConfig>
  docKey: string
  blocksPath: string
  selectedIndex: number | null
  onSelect: (index: number | null) => void
  collapsed: boolean
  onToggleCollapse: () => void
}

interface BlockOptionFieldsProps {
  config?: BlockConfig
  docKey: string
  blocksPath: string
  index: number
}

/** The selected block's options, rendered inside its own accordion row. */
function BlockOptionFields({
  config,
  docKey,
  blocksPath,
  index,
}: BlockOptionFieldsProps): ReactNode {
  const options = config?.options
  if (!options || Object.keys(options).length === 0) {
    return <p className="text-muted px-2 py-1">This block has no options.</p>
  }
  return (
    <div className="px-2 py-1">
      {Object.entries(options).map(([name, def]) => (
        <Field
          key={name}
          name={`${blocksPath}.${index}.options.${name}`}
          def={def}
          docKey={docKey}
        />
      ))}
    </div>
  )
}

export function BlockOptionsSidebar({
  blocks,
  configs,
  docKey,
  blocksPath,
  selectedIndex,
  onSelect,
  collapsed,
  onToggleCollapse,
}: BlockOptionsSidebarProps): ReactNode {
  return (
    <aside
      data-block-sidebar
      data-collapsed={collapsed}
      // sticky + self-start: the canvas is as tall as its content, so the list has to
      // stay put as the page scrolls past it rather than stretching alongside
      className={cn(
        'border-border flex flex-col border-l pl-1 font-mono text-sm',
        'sticky top-2 max-h-[calc(100vh-1rem)] self-start overflow-y-auto',
      )}
    >
      <button
        type="button"
        aria-label={collapsed ? 'Expand block list' : 'Collapse block list'}
        onClick={onToggleCollapse}
        className="border-border bg-card mb-1 flex cursor-pointer items-center justify-center border p-1"
      >
        {collapsed ? <ArrowLineLeft size={16} /> : <ArrowLineRight size={16} />}
      </button>
      <ul className="m-0 list-none p-0">
        {blocks.map((b, i) => {
          const config = configs[b.block]
          const label = config?.label ?? b.block
          const expanded = i === selectedIndex
          return (
            <li key={b.id} className="border-border border-b">
              <button
                type="button"
                data-block-select={i}
                aria-expanded={expanded}
                aria-label={collapsed ? label : undefined}
                title={collapsed ? label : undefined}
                // selecting is what expands the row, and what scrolls the canvas to it
                onClick={() => onSelect(expanded ? null : i)}
                className={cn(
                  'flex w-full cursor-pointer items-center gap-2 px-2 py-1 text-left',
                  collapsed && 'justify-center px-0',
                  expanded && 'bg-muted',
                )}
              >
                <ConfigIcon name={config?.icon} />
                {!collapsed && (
                  <>
                    <span className="flex-1 truncate">{label}</span>
                    {/* one caret that turns, rather than two that swap — it tracks the panel */}
                    <motion.span
                      aria-hidden="true"
                      className="flex"
                      animate={{ rotate: expanded ? 90 : 0 }}
                      transition={CARET_TRANSITION}
                    >
                      <CaretRight size={14} />
                    </motion.span>
                  </>
                )}
              </button>
              <AnimatePresence initial={false}>
                {expanded && !collapsed && (
                  <motion.div
                    key="options"
                    className="overflow-hidden"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={PANEL_TRANSITION}
                  >
                    <BlockOptionFields
                      config={config}
                      docKey={docKey}
                      blocksPath={blocksPath}
                      index={i}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
