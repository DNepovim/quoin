import type { CollectionDef } from '@quoin/core'
import { DocumentForm } from '../form/DocumentForm'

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
      <DocumentForm collection={collection} def={def} docKey={collection} />
    </section>
  )
}

export function ListView({ collection, def }: { collection: string; def: CollectionDef }) {
  return (
    <section data-view="list" data-collection={collection}>
      <h1>{def.label}</h1>
      <p className="text-muted">List view — coming in a later plan.</p>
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
      <p className="text-muted">Item editor — coming in a later plan.</p>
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
