import type { Adapter, QuoinConfig } from '@quoin/core'
import { AdapterProvider } from './data/AdapterContext'
import { buildAdminNav } from './nav/buildAdminNav'
import { useAdminRouter } from './nav/useAdminRouter'
import { PublishBar } from './PublishBar'
import { AppShell } from './shell/AppShell'
import type { SidebarItem } from './shell/Sidebar'
import { AdminStoreProvider } from './store/AdminStoreContext'
import { ViewRouter } from './views/ViewRouter'

export interface AdminAppProps {
  config: QuoinConfig
  adapter: Adapter
}

export function AdminApp({ config, adapter }: AdminAppProps) {
  const router = useAdminRouter()
  const items: SidebarItem[] = buildAdminNav(config).map((nav) => ({
    id: nav.id,
    label: nav.label,
    onSelect: () => router.openCollection(nav.id),
  }))

  return (
    <AdapterProvider adapter={adapter}>
      <AdminStoreProvider>
        <AppShell items={items}>
          <PublishBar config={config} />
          <ViewRouter config={config} route={router.route} onOpenItem={router.openItem} />
        </AppShell>
      </AdminStoreProvider>
    </AdapterProvider>
  )
}
