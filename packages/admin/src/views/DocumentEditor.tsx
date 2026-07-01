import type { CollectionDef } from '@quoin/core'
import type { ReactNode } from 'react'
import { useDocument } from '../data/useDocument'
import { DocumentForm } from '../form/DocumentForm'

export interface DocumentEditorProps {
  collection: string
  def: CollectionDef
  slug?: string
}

export function DocumentEditor({ collection, def, slug }: DocumentEditorProps): ReactNode {
  const load = useDocument(collection, def, slug)

  if (load.status === 'loading') {
    return <p data-loading>Loading…</p>
  }
  if (load.status === 'error') {
    return (
      <p role="alert" className="text-destructive">
        {load.error}
      </p>
    )
  }

  const docKey = slug ? `${collection}/${slug}` : collection
  return (
    <DocumentForm
      collection={collection}
      def={def}
      docKey={docKey}
      slug={slug}
      initialData={load.data}
    />
  )
}
