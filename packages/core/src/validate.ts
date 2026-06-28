import { z } from 'zod'
import type { CollectionDef } from './collections/types'
import { buildFieldSchema } from './fields/schema'

export interface FieldError {
  path: string
  message: string
}

export type ValidationResult = { ok: true } | { ok: false; errors: FieldError[] }

/** Validate a document's data against its collection's field definitions. */
export function validateDocument(def: CollectionDef, data: unknown): ValidationResult {
  const shape: Record<string, z.ZodType> = {}
  for (const [name, field] of Object.entries(def.fields)) {
    shape[name] = buildFieldSchema(field)
  }
  const result = z.object(shape).safeParse(data)
  if (result.success) return { ok: true }

  const errors: FieldError[] = result.error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }))
  return { ok: false, errors }
}
