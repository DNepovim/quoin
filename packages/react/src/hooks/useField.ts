import { fieldPlaceholder } from '@quoin/core'
import { useEffect, type ReactNode } from 'react'
import { useStore } from 'zustand'
import { useFieldContext } from '../context/FieldContext'
import { createEditorStore } from '../store/editor'
import type { FieldInput, SetValueOpts } from '../store/editor'
import { useInlineEditable } from './useInlineEditable'

export interface FieldReturn {
  value: unknown
  name: string
  children?: ReactNode
  setValue?: (value: unknown, opts?: SetValueOpts) => void
  ref?: (el: HTMLElement | null) => void
  'data-quoin-field'?: string
  [key: string]: unknown
}

const INLINE_TEXT = new Set(['text', 'textarea', 'code'])

const TEXT_TYPES = new Set(['text', 'textarea', 'richtext', 'code'])
const SPREAD_TYPES = new Set(['image', 'file', 'link', 'group'])

function shape(def: FieldInput, value: unknown): FieldReturn {
  const base: FieldReturn = { value, name: def.name }
  if (TEXT_TYPES.has(def.type)) return { ...base, children: value as ReactNode }
  if (value && typeof value === 'object' && SPREAD_TYPES.has(def.type)) {
    return { ...base, ...(value as Record<string, unknown>) }
  }
  return base
}

// A stable empty store so `useStore` is always called even without a provider.
const FALLBACK_STORE = createEditorStore()

export function useField(def: FieldInput): FieldReturn {
  const ctx = useFieldContext()
  const path = ctx && ctx.blockPath ? `${ctx.blockPath}.${def.name}` : def.name

  // Always subscribe (rules-of-hooks-safe). When there's no provider, read the default.
  const value = useStore(
    // Fall back to a throwaway selector store via the context's store; when no ctx, use default.
    ctx ? ctx.store : FALLBACK_STORE,
    (s) => (ctx ? s.getValue(ctx.docKey, path) : undefined),
  )

  const name = def.name
  useEffect(() => {
    if (!ctx || ctx.mode !== 'edit') return
    ctx.store.getState().registerField(ctx.blockId, def)
    return () => ctx.store.getState().unregisterField(ctx.blockId, name)
  }, [ctx, name, path]) // dep on def.name (stable string) not def object — avoids per-render re-registration

  // Compute resolved/base BEFORE hook calls so valueStr is available
  const resolved = value ?? def.default
  const base = shape(def, resolved)
  const valueStr = typeof resolved === 'string' ? resolved : String(resolved ?? '')

  const isInlineText = INLINE_TEXT.has(def.type)
  const active = !!ctx && ctx.mode === 'edit' && isInlineText
  const { ref } = useInlineEditable(
    active,
    valueStr,
    (text) => {
      if (ctx && ctx.mode === 'edit') ctx.store.getState().setValue(ctx.docKey, path, text)
    },
    fieldPlaceholder(def),
  )

  if (!ctx || ctx.mode === 'public') return base

  // Active inline-text: hook owns the DOM text — return NO children, NO setValue
  if (isInlineText) {
    return {
      value,
      name,
      ref,
      'data-quoin-field': `${ctx.docKey}:${ctx.blockId}:${def.name}`,
    }
  }

  // Non-inline-text edit (image/link/select/etc): keep setValue for programmatic editing
  const editProps: FieldReturn = {
    ...base,
    // Resolved here so every non-inline input — richtext above all — shows the
    // same placeholder as a plain text field would.
    placeholder: fieldPlaceholder(def),
    // What a richtext field allows; ignored by every other input.
    restrict:
      def.type === 'richtext'
        ? { inline: def.inline, marks: def.marks, nodes: def.nodes }
        : undefined,
    // Opts pass straight through so a field that produces many rapid edits —
    // richtext, above all — can coalesce them into one undo entry.
    setValue: (v: unknown, opts?: SetValueOpts) =>
      ctx.store.getState().setValue(ctx.docKey, path, v, opts),
    'data-quoin-field': `${ctx.docKey}:${ctx.blockId}:${def.name}`,
  }
  return editProps
}
