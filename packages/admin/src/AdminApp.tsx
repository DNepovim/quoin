import type { QuoinConfig } from '@quoin/core'
import { buildAdminNav } from './nav/buildAdminNav'
import { useAdminRouter } from './nav/useAdminRouter'
import { AppShell } from './shell/AppShell'
import type { SidebarItem } from './shell/Sidebar'
import { AdminStoreProvider } from './store/AdminStoreContext'
import { ViewRouter } from './views/ViewRouter'

export interface AdminAppProps {
  config: QuoinConfig
}

export function AdminApp({ config }: AdminAppProps) {
  const router = useAdminRouter()
  const items: SidebarItem[] = buildAdminNav(config).map((nav) => ({
    id: nav.id,
    label: nav.label,
    onSelect: () => router.openCollection(nav.id),
  }))

  return (
    <AdminStoreProvider>
      <AppShell items={items}>
        <ViewRouter config={config} route={router.route} />
      </AppShell>
    </AdminStoreProvider>
  )
}
