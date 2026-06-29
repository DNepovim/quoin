import type { QuoinConfig } from '@quoin/core'
import type { AdminRoute } from '../nav/useAdminRouter'
import { HomeView, ItemView, ListView, NotFoundView, SingleDocumentView } from './views'

export function ViewRouter({ config, route }: { config: QuoinConfig; route: AdminRoute }) {
  if (route.kind === 'home') return <HomeView />

  const def = config.collections[route.collection]
  if (!def) return <NotFoundView collection={route.collection} />

  if (route.kind === 'item') {
    return <ItemView collection={route.collection} slug={route.slug} def={def} />
  }
  return def.type === 'single' ? (
    <SingleDocumentView collection={route.collection} def={def} />
  ) : (
    <ListView collection={route.collection} def={def} />
  )
}
