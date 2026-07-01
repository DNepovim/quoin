import type { FieldError, QuoinConfig } from '@quoin/core'
import type { DocState } from '@quoin/react'
import { validateField } from '../form/validateField'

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
    const data = doc.data as Record<string, unknown>
    const errors: FieldError[] = []
    for (const [name, fieldDef] of Object.entries(def.fields)) {
      const message = validateField(fieldDef, data[name])
      if (message) errors.push({ path: name, message })
    }
    if (errors.length > 0) {
      invalid.push({ collection: doc.collection, slug: doc.slug, errors })
    }
  }
  return invalid
}
