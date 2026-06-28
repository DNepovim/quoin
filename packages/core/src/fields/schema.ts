import { z, type ZodType } from 'zod'
import type { FieldDef, SelectFieldDef } from './types'

const mediaSchema = z.object({
  src: z.string(),
  alt: z.string().optional(),
  width: z.number().optional(),
  height: z.number().optional(),
})

const linkSchema = z.object({
  href: z.string(),
  label: z.string().optional(),
})

function selectValues(def: SelectFieldDef): [string, ...string[]] {
  const values = def.options.map((o) => (typeof o === 'string' ? o : o.value))
  if (values.length === 0)
    throw new Error('select/multiselect field must declare at least one option')
  return values as [string, ...string[]]
}

/** Base schema for a field type, before required/default/custom-validate are applied. */
function baseSchema(def: FieldDef): ZodType {
  switch (def.type) {
    case 'text':
    case 'textarea':
    case 'richtext':
    case 'code':
    case 'color':
      return z.string()
    case 'number':
      return z.number()
    case 'boolean':
      return z.boolean()
    case 'date':
      return z.string() // ISO 8601 string
    case 'select':
      return z.enum(selectValues(def))
    case 'multiselect':
      return z.array(z.enum(selectValues(def)))
    case 'image':
    case 'file':
      return mediaSchema
    case 'link':
      return linkSchema
    case 'reference':
      return def.multiple ? z.array(z.string()) : z.string()
    case 'list':
      return z.array(buildFieldSchema(def.of))
    case 'group': {
      const shape: Record<string, ZodType> = {}
      for (const [key, field] of Object.entries(def.fields)) {
        shape[key] = buildFieldSchema(field)
      }
      return z.object(shape)
    }
    case 'json':
      return z.unknown()
    case 'blocks':
      // Block instances: { block, id, fields, options }. Detailed per-block
      // validation happens in the runtime; here we accept structured entries.
      return z.array(
        z.object({
          block: z.string(),
          id: z.string(),
          fields: z.record(z.string(), z.unknown()).optional(),
          options: z.record(z.string(), z.unknown()).optional(),
        }),
      )
    default:
      // custom:<name> — opaque at the core level; the custom input validates in the runtime.
      return z.unknown()
  }
}

/** Build a Zod schema for a field definition, applying required/default/custom validate. */
export function buildFieldSchema(def: FieldDef): ZodType {
  let schema = baseSchema(def)
  if (def.validate) schema = z.intersection(schema, def.validate)
  if (!def.required) schema = schema.optional()
  if (def.default !== undefined) schema = schema.default(def.default)
  return schema
}
