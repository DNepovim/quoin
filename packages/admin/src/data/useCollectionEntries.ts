// packages/admin/src/data/useCollectionEntries.ts
import type { CollectionDef, DocumentData } from '@quoin/core'
import { useStore } from 'zustand'
import { useEditorStore } from '../store/AdminStoreContext'
import { useCollectionItems } from './useCollectionItems'

export interface CollectionEntry {
  slug: string
  data: DocumentData
  pending: boolean
}

export type EntriesLoad =
  | { status: 'loading' }
  | { status: 'ready'; entries: CollectionEntry[] }
  | { status: 'error'; error: string }

export function useCollectionEntries(name: string, def: CollectionDef): EntriesLoad {
  const store = useEditorStore()
  const load = useCollectionItems(name, def)
  // A primitive-ish key of this collection's pending doc slugs, so the selector is stable.
  const prefix = `${name}/`
  const pendingKey = useStore(store, (s) =>
    s
      .pendingKeys()
      .filter((k) => k.startsWith(prefix))
      .sort()
      .join(','),
  )

  if (load.status !== 'ready') return load

  const state = store.getState()
  const pendingSlugs = pendingKey ? pendingKey.split(',') : []
  const bySlug = new Map<string, CollectionEntry>()
  for (const item of load.items) bySlug.set(item.slug, { ...item, pending: false })
  for (const key of pendingSlugs) {
    const doc = state.documents[key]
    if (!doc) continue
    const slug = key.slice(prefix.length)
    bySlug.set(slug, { slug, data: doc.data, pending: true })
  }
  return { status: 'ready', entries: [...bySlug.values()] }
}
