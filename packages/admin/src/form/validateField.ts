import type { FieldDef } from '@quoin/core'
import { buildFieldSchema } from '@quoin/core'

function isEmpty(value: unknown): boolean {
  return value === undefined || value === null || value === ''
}

export function validateField(def: FieldDef, value: unknown): string | undefined {
  if (def.required && isEmpty(value)) {
    return `${def.label ?? 'This field'} is required`
  }
  const result = buildFieldSchema(def).safeParse(value)
  if (result.success) return undefined
  return result.error.issues[0]?.message
}
