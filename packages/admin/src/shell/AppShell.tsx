import { motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { ThemeProvider } from '../theme/ThemeProvider'
import { Sidebar, SIDEBAR_COLLAPSED, SIDEBAR_EXPANDED, type SidebarItem } from './Sidebar'

export interface AppShellProps {
  items: SidebarItem[]
  footer?: ReactNode
  children: ReactNode
}

export function AppShell({ items, footer, children }: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false)
  const width = collapsed ? SIDEBAR_COLLAPSED : SIDEBAR_EXPANDED

  return (
    <ThemeProvider>
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        items={items}
        footer={footer}
      />
      <motion.main
        animate={{ marginLeft: width, maxWidth: `calc(100vw - ${width})` }}
        transition={{ duration: 0.3, ease: 'easeInOut' }}
        style={{
          marginLeft: width,
          maxWidth: `calc(100vw - ${width})`,
          minHeight: '80vh',
          padding: '2.4em',
        }}
      >
        {children}
      </motion.main>
    </ThemeProvider>
  )
}
