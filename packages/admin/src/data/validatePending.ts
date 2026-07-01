import type { FieldError, QuoinConfig } from '@quoin/core'
import { validateDocument } from '@quoin/core'
import type { DocState } from '@quoin/react'

export interface InvalidDocument {
  collection: string
  slug?: string
  errors: FieldError[]
}

export function validatePending(config: QuoinConfig, docStates: DocState[]): InvalidDocument[] {
  const invalid: InvalidDocument[] = []
  for (const doc of docStates) {
    const def = config.collections[doc.collection]
    if (!def) continue
    const result = validateDocument(def, doc.data)
    if (!result.ok) {
      invalid.push({ collection: doc.collection, slug: doc.slug, errors: result.errors })
    }
  }
  return invalid
}
