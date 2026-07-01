import type { CollectionDef, DocumentData } from '@quoin/core'
import { parseDocument, resolveContentPath } from '@quoin/core'
import { useEffect, useState } from 'react'
import { useAdapter } from './AdapterContext'

export type DocumentLoad =
  | { status: 'loading' }
  | { status: 'ready'; data: DocumentData | undefined }
  | { status: 'error'; error: string }

export function useDocument(
  name: string,
  def: CollectionDef,
  slug?: string,
  locale?: string,
): DocumentLoad {
  const adapter = useAdapter()
  const [state, setState] = useState<DocumentLoad>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    setState({ status: 'loading' })
    const path = resolveContentPath(name, def, { slug, locale })
    adapter
      .read(path)
      .then((raw) => {
        if (cancelled) return
        const data = raw === null ? undefined : parseDocument(raw, def.format ?? 'json')
        setState({ status: 'ready', data })
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setState({ status: 'error', error: e instanceof Error ? e.message : String(e) })
      })
    return () => {
      cancelled = true
    }
  }, [adapter, name, def, slug, locale])

  return state
}
