import type { QuoinConfig } from '@quoin/core'
import type { AdminRoute } from '../nav/useAdminRouter'
import { ListView } from './ListView'
import { HomeView, ItemView, NotFoundView, SingleDocumentView } from './views'

export interface ViewRouterProps {
  config: QuoinConfig
  route: AdminRoute
  onOpenItem?: (collection: string, slug: string) => void
}

export function ViewRouter({ config, route, onOpenItem }: ViewRouterProps) {
  if (route.kind === 'home') return <HomeView />

  const def = config.collections[route.collection]
  if (!def) return <NotFoundView collection={route.collection} />

  if (route.kind === 'item') {
    return <ItemView collection={route.collection} slug={route.slug} def={def} />
  }
  return def.type === 'single' ? (
    <SingleDocumentView collection={route.collection} def={def} />
  ) : (
    <ListView collection={route.collection} def={def} onOpenItem={onOpenItem} />
  )
}
