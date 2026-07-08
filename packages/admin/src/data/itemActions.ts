import type { CollectionDef, DocumentData } from '@quoin/core'
import type { DocState, EditorStore } from '@quoin/react'

export function itemDocKey(collection: string, slug: string): string {
  return `${collection}/${slug}`
}

function seedDefaults(def: CollectionDef): DocumentData {
  const data: DocumentData = {}
  for (const [name, field] of Object.entries(def.fields)) {
    if (field.default !== undefined) data[name] = field.default
  }
  return data
}

export function createItem(
  store: EditorStore,
  collection: string,
  def: CollectionDef,
  slug: string,
): string {
  const key = itemDocKey(collection, slug)
  const data = seedDefaults(def)
  store.getState().createDoc(key, { collection, slug, data, baseData: {} })
  return key
}

export function duplicateItem(
  store: EditorStore,
  collection: string,
  def: CollectionDef,
  slug: string,
  source: DocumentData,
): string {
  const key = itemDocKey(collection, slug)
  const data = structuredClone(source)
  store.getState().createDoc(key, { collection, slug, data, baseData: {} })
  return key
}

export function docStateKey(doc: DocState): string {
  return doc.slug ? `${doc.collection}/${doc.slug}` : doc.collection
}

export function deleteItem(store: EditorStore, collection: string, slug: string): string {
  const key = itemDocKey(collection, slug)
  if (!store.getState().documents[key]) {
    store.getState().open(key, { collection, slug, data: {}, baseData: {} })
  }
  store.getState().markDeleted(key)
  return key
}
