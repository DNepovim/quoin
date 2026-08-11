import type { Adapter, BlockConfig, QuoinConfig } from '@quoin/core'
import { ConfigIcon } from '@quoin/react'
import type { BlockRegistry } from '@quoin/react'
import { BlockConfigProvider } from './blocks/BlockConfigContext'
import { BlockRegistryProvider } from './blocks/BlockRegistryContext'
import { CanvasStylesProvider } from './blocks/CanvasStylesContext'
import { AdapterProvider } from './data/AdapterContext'
import { buildAdminNav } from './nav/buildAdminNav'
import { useAdminRouter } from './nav/useAdminRouter'
import { PublishBar } from './PublishBar'
import { AppShell } from './shell/AppShell'
import type { SidebarItem } from './shell/Sidebar'
import { AdminStoreProvider } from './store/AdminStoreContext'
import { HistoryShortcuts } from './store/useHistoryShortcuts'
import { ViewRouter } from './views/ViewRouter'

export interface AdminAppProps {
  config: QuoinConfig
  adapter: Adapter
  blocks?: BlockRegistry
  blockConfigs?: Record<string, BlockConfig>
  canvasStyles?: string[]
}

export function AdminApp({ config, adapter, blocks, blockConfigs, canvasStyles }: AdminAppProps) {
  const router = useAdminRouter()
  const items: SidebarItem[] = buildAdminNav(config).map((nav) => ({
    id: nav.id,
    label: nav.label,
    icon: <ConfigIcon name={nav.icon} />,
    onSelect: () => router.openCollection(nav.id),
  }))

  return (
    <BlockRegistryProvider registry={blocks}>
      <BlockConfigProvider configs={blockConfigs}>
        <CanvasStylesProvider styles={canvasStyles}>
          <AdapterProvider adapter={adapter}>
            <AdminStoreProvider>
              <HistoryShortcuts />
              <AppShell items={items}>
                <PublishBar config={config} />
                <ViewRouter config={config} route={router.route} onOpenItem={router.openItem} />
              </AppShell>
            </AdminStoreProvider>
          </AdapterProvider>
        </CanvasStylesProvider>
      </BlockConfigProvider>
    </BlockRegistryProvider>
  )
}
