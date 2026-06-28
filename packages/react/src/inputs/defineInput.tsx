import type { ReactNode } from 'react'

export interface InputComponentProps<TValue = unknown> {
  value: TValue
  onChange: (value: TValue) => void
  field: { name: string; label?: string; required?: boolean }
  error?: string
}

export interface InputDefinition<TValue = unknown> {
  name: string
  component: (props: InputComponentProps<TValue>) => ReactNode
  defaultValue?: TValue
  listCell?: (value: TValue) => ReactNode
}

/** Define a custom input usable in any collection field or block field. */
export function defineInput<TValue = unknown>(
  def: InputDefinition<TValue>,
): InputDefinition<TValue> {
  return def
}

export interface InputRegistry {
  get: (name: string) => InputDefinition<unknown> | undefined
  has: (name: string) => boolean
}

export function createInputRegistry(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  inputs: readonly InputDefinition<any>[],
): InputRegistry {
  const map = new Map(inputs.map((i) => [i.name, i]))
  return {
    get: (name) => map.get(name),
    has: (name) => map.has(name),
  }
}
