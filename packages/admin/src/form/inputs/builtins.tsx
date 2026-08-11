import { fieldPlaceholder } from '@quoin/core'
import type { FieldInput, SetValueOpts } from '@quoin/react'
import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { BlocksInput } from './BlocksInput'
import { RichTextInput } from './RichTextInput'

export interface BuiltinInputProps {
  value: unknown
  onChange: (value: unknown, opts?: SetValueOpts) => void
  def: FieldInput
  error?: string
  docKey?: string
}

export type BuiltinInputComponent = (props: BuiltinInputProps) => ReactNode

const CONTROL = 'block w-full border border-border bg-card px-3 py-1 font-mono text-foreground'

function controlClass(error?: string): string {
  return cn(CONTROL, error && 'border-destructive')
}

export function TextInput({ value, onChange, def, error }: BuiltinInputProps): ReactNode {
  return (
    <input
      id={def.name}
      type="text"
      value={typeof value === 'string' ? value : ''}
      placeholder={fieldPlaceholder(def)}
      aria-invalid={error ? true : undefined}
      className={controlClass(error)}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

export function TextareaInput({ value, onChange, def, error }: BuiltinInputProps): ReactNode {
  return (
    <textarea
      id={def.name}
      value={typeof value === 'string' ? value : ''}
      placeholder={fieldPlaceholder(def)}
      aria-invalid={error ? true : undefined}
      className={controlClass(error)}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

export function NumberInput({ value, onChange, def, error }: BuiltinInputProps): ReactNode {
  return (
    <input
      id={def.name}
      type="number"
      value={typeof value === 'number' ? value : ''}
      placeholder={fieldPlaceholder(def)}
      aria-invalid={error ? true : undefined}
      className={controlClass(error)}
      onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.valueAsNumber)}
    />
  )
}

export function BooleanInput({ value, onChange, def, error }: BuiltinInputProps): ReactNode {
  return (
    <input
      id={def.name}
      type="checkbox"
      checked={value === true}
      aria-invalid={error ? true : undefined}
      aria-label={def.label ?? def.name}
      onChange={(e) => onChange(e.target.checked)}
    />
  )
}

export function SelectInput({ value, onChange, def, error }: BuiltinInputProps): ReactNode {
  const options = def.type === 'select' || def.type === 'multiselect' ? def.options : []
  return (
    <select
      id={def.name}
      value={typeof value === 'string' ? value : ''}
      aria-invalid={error ? true : undefined}
      className={controlClass(error)}
      onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.value)}
    >
      <option value="">—</option>
      {options.map((o) => {
        const val = typeof o === 'string' ? o : o.value
        const label = typeof o === 'string' ? o : o.label
        return (
          <option key={val} value={val}>
            {label}
          </option>
        )
      })}
    </select>
  )
}

export function DateInput({ value, onChange, def, error }: BuiltinInputProps): ReactNode {
  return (
    <input
      id={def.name}
      type="date"
      value={typeof value === 'string' ? value : ''}
      aria-invalid={error ? true : undefined}
      className={controlClass(error)}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

export const BUILTIN_INPUTS: Record<string, BuiltinInputComponent> = {
  text: TextInput,
  textarea: TextareaInput,
  number: NumberInput,
  boolean: BooleanInput,
  select: SelectInput,
  date: DateInput,
  richtext: RichTextInput,
  blocks: BlocksInput,
}
