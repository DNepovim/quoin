import type { FieldDef } from '@quoin/core'
import type { InputDefinition, InputRegistry } from '@quoin/react'
import { BUILTIN_INPUTS, type BuiltinInputComponent } from './inputs/builtins'

export type ResolvedInput =
  | { kind: 'builtin'; component: BuiltinInputComponent }
  | { kind: 'custom'; input: InputDefinition<unknown> | undefined }

const CUSTOM_PREFIX = 'custom:'

export function resolveInput(def: FieldDef, registry?: InputRegistry): ResolvedInput | undefined {
  if (def.type.startsWith(CUSTOM_PREFIX)) {
    const name = def.type.slice(CUSTOM_PREFIX.length)
    return { kind: 'custom', input: registry?.get(name) }
  }
  const component = BUILTIN_INPUTS[def.type]
  return component ? { kind: 'builtin', component } : undefined
}
