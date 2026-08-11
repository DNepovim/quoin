import type { FieldDef } from '@quoin/core'
import type { FieldInput, InputRegistry, SetValueOpts } from '@quoin/react'
import { useState, type ReactNode } from 'react'
import { useStore } from 'zustand'
import { useEditorStore } from '../store/AdminStoreContext'
import { resolveInput } from './resolveInput'
import { validateField } from './validateField'

export interface FieldProps {
  name: string
  def: FieldDef
  docKey: string
  registry?: InputRegistry
}

const EMPTY_DOC: Record<string, unknown> = {}

export function Field({ name, def, docKey, registry }: FieldProps): ReactNode {
  const store = useEditorStore()
  const value = useStore(store, (s) => s.getValue(docKey, name))
  const docData = useStore(store, (s) => s.documents[docKey]?.data ?? EMPTY_DOC)
  const [touched, setTouched] = useState(false)

  if (def.showIf && !def.showIf(docData)) return null

  const fieldInput: FieldInput = { ...def, name }
  const error = touched ? validateField(def, value) : undefined
  // Opts pass through so richtext can coalesce a typing run into one undo entry.
  const onChange = (next: unknown, opts?: SetValueOpts) =>
    store.getState().setValue(docKey, name, next, opts)
  const resolved = resolveInput(def, registry)

  return (
    <div data-quoin-field={name} className="mb-4" onBlur={() => setTouched(true)}>
      <label htmlFor={name} className="text-foreground mb-1 block font-mono text-sm">
        {def.label ?? name}
        {def.required ? ' *' : ''}
      </label>
      {resolved?.kind === 'builtin' ? (
        <resolved.component
          value={value}
          onChange={onChange}
          def={fieldInput}
          error={error}
          docKey={docKey}
        />
      ) : resolved?.kind === 'custom' && resolved.input ? (
        <resolved.input.component
          value={value}
          onChange={onChange}
          field={{ name, label: def.label, required: def.required }}
          error={error}
        />
      ) : (
        <p data-unsupported className="text-muted">
          Unsupported field type: {def.type}
        </p>
      )}
      {def.description ? <p className="text-muted mt-1 text-sm">{def.description}</p> : null}
      {error ? (
        <p role="alert" className="text-destructive mt-1 text-sm">
          {error}
        </p>
      ) : null}
    </div>
  )
}
