import type { CollectionDef, QuoinConfig } from '@quoin/core'

export interface AdminNavItem {
  id: string
  label: string
  type: CollectionDef['type']
  /** Name of the collection's configured icon, if it declares one. */
  icon?: string
}

export function buildAdminNav(config: QuoinConfig): AdminNavItem[] {
  return Object.entries(config.collections).map(([id, def]) => ({
    id,
    label: def.label,
    type: def.type,
    icon: def.icon,
  }))
}
