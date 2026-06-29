import { useCallback, useMemo, useState } from 'react'

export type AdminRoute =
  | { kind: 'home' }
  | { kind: 'collection'; collection: string }
  | { kind: 'item'; collection: string; slug: string }

export interface AdminRouter {
  route: AdminRoute
  openCollection: (collection: string) => void
  openItem: (collection: string, slug: string) => void
  goHome: () => void
}

export function useAdminRouter(initial: AdminRoute = { kind: 'home' }): AdminRouter {
  const [route, setRoute] = useState<AdminRoute>(initial)
  const openCollection = useCallback(
    (collection: string) => setRoute({ kind: 'collection', collection }),
    [],
  )
  const openItem = useCallback(
    (collection: string, slug: string) => setRoute({ kind: 'item', collection, slug }),
    [],
  )
  const goHome = useCallback(() => setRoute({ kind: 'home' }), [])
  return useMemo(
    () => ({ route, openCollection, openItem, goHome }),
    [route, openCollection, openItem, goHome],
  )
}
