import type { CollectionDef, DocumentData } from '@quoin/core'
import { parseDocument } from '@quoin/core'
import { useEffect, useState } from 'react'
import { useAdapter } from './AdapterContext'
import { collectionListDir, slugFromFilePath } from './paths'

export interface CollectionItem {
  slug: string
  data: DocumentData
}

export type ItemsLoad =
  | { status: 'loading' }
  | { status: 'ready'; items: CollectionItem[] }
  | { status: 'error'; error: string }

export function useCollectionItems(name: string, def: CollectionDef, locale?: string): ItemsLoad {
  const adapter = useAdapter()
  const [state, setState] = useState<ItemsLoad>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    setState({ status: 'loading' })
    const dir = collectionListDir(name, def, locale)
    const format = def.format ?? 'json'
    adapter
      .list(dir)
      .then((paths) =>
        Promise.all(
          paths.map(async (p) => {
            const raw = await adapter.read(p)
            const data = raw === null ? {} : parseDocument(raw, format)
            return { slug: slugFromFilePath(p, dir), data }
          }),
        ),
      )
      .then((items) => {
        if (!cancelled) setState({ status: 'ready', items })
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setState({ status: 'error', error: e instanceof Error ? e.message : String(e) })
      })
    return () => {
      cancelled = true
    }
  }, [adapter, name, def, locale])

  return state
}
