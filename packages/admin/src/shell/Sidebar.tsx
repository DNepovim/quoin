import { ArrowLineLeft, ArrowLineRight } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

export const SIDEBAR_COLLAPSED = '3.8em'
export const SIDEBAR_EXPANDED = '12em'

export interface SidebarItem {
  id: string
  label: string
  icon?: ReactNode
  onSelect: () => void
}

export interface SidebarProps {
  collapsed: boolean
  onToggleCollapse: () => void
  items: SidebarItem[]
  footer?: ReactNode
}

export function Sidebar({ collapsed, onToggleCollapse, items, footer }: SidebarProps) {
  return (
    <motion.aside
      data-collapsed={collapsed}
      animate={{ width: collapsed ? SIDEBAR_COLLAPSED : SIDEBAR_EXPANDED }}
      transition={{ duration: 0.3, ease: 'easeInOut' }}
      style={{ width: collapsed ? SIDEBAR_COLLAPSED : SIDEBAR_EXPANDED }}
      className={cn(
        'fixed inset-y-0 left-0 flex flex-col justify-between overflow-hidden',
        'border-border bg-background border-r p-[0.4rem]',
      )}
    >
      <div>
        {/* Wordmark, abbreviated to its initial once there is no room for it. */}
        <p
          data-quoin-brand
          className="mb-[0.4rem] truncate px-4 py-[0.4em] text-center text-[1.1em] tracking-wide"
        >
          {collapsed ? 'Q' : 'Quoin'}
        </p>
        <nav aria-label="Admin navigation">
          <ul className="m-0 list-none p-0">
            {items.map((item) => (
              <li key={item.id} className="border-border border">
                <button
                  type="button"
                  onClick={item.onSelect}
                  className={cn(
                    'bg-card flex w-full cursor-pointer items-center gap-2 py-[0.4em] text-left',
                    collapsed ? 'justify-center px-0' : 'px-4',
                  )}
                >
                  {item.icon}
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="flex flex-col">
        {footer}
        <button
          type="button"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={onToggleCollapse}
          className="border-border bg-card flex cursor-pointer items-center justify-center border p-[0.4em]"
        >
          {collapsed ? <ArrowLineRight size={16} /> : <ArrowLineLeft size={16} />}
        </button>
      </div>
    </motion.aside>
  )
}
