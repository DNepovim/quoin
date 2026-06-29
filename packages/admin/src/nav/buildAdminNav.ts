import type { CollectionDef, QuoinConfig } from '@quoin/core'

export interface AdminNavItem {
  id: string
  label: string
  type: CollectionDef['type']
}

export function buildAdminNav(config: QuoinConfig): AdminNavItem[] {
  return Object.entries(config.collections).map(([id, def]) => ({
    id,
    label: def.label,
    type: def.type,
  }))
}
