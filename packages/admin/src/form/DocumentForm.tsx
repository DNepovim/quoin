// packages/admin/src/form/DocumentForm.tsx
import type { CollectionDef, DocumentData } from '@quoin/core'
import type { InputRegistry } from '@quoin/react'
import { useEffect, type ReactNode } from 'react'
import { useEditorStore } from '../store/AdminStoreContext'
import { Field } from './Field'

export interface DocumentFormProps {
  collection: string
  def: CollectionDef
  docKey: string
  initialData?: DocumentData
  slug?: string
  registry?: InputRegistry
}

function seedData(def: CollectionDef, initialData?: DocumentData): DocumentData {
  const data: DocumentData = { ...(initialData ?? {}) }
  for (const [name, field] of Object.entries(def.fields)) {
    if (data[name] === undefined && field.default !== undefined) {
      data[name] = field.default
    }
  }
  return data
}

export function DocumentForm({
  collection,
  def,
  docKey,
  initialData,
  slug,
  registry,
}: DocumentFormProps): ReactNode {
  const store = useEditorStore()

  useEffect(() => {
    if (store.getState().documents[docKey]) return
    const data = seedData(def, initialData)
    store.getState().open(docKey, { collection, slug, data, baseData: data })
  }, [store, docKey, collection, slug, def, initialData])

  return (
    <form data-document-form={docKey}>
      {Object.entries(def.fields).map(([name, field]) => (
        <Field key={name} name={name} def={field} docKey={docKey} registry={registry} />
      ))}
    </form>
  )
}
