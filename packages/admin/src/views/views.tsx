import type { CollectionDef } from '@quoin/core'
import { DocumentEditor } from './DocumentEditor'

export function HomeView() {
  return (
    <section data-view="home">
      <h1>Quoin admin</h1>
      <p className="text-muted">Select a collection from the sidebar.</p>
    </section>
  )
}

export function SingleDocumentView({
  collection,
  def,
}: {
  collection: string
  def: CollectionDef
}) {
  return (
    <section data-view="single" data-collection={collection}>
      <h1>{def.label}</h1>
      <DocumentEditor collection={collection} def={def} />
    </section>
  )
}

export function ItemView({
  collection,
  slug,
  def,
}: {
  collection: string
  slug: string
  def: CollectionDef
}) {
  return (
    <section data-view="item" data-collection={collection} data-slug={slug}>
      <h1>
        {def.label}: {slug}
      </h1>
      <DocumentEditor collection={collection} def={def} slug={slug} />
    </section>
  )
}

export function NotFoundView({ collection }: { collection: string }) {
  return (
    <section data-view="not-found">
      <h1>Not found</h1>
      <p className="text-muted">No collection "{collection}".</p>
    </section>
  )
}
