import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { EditorStore } from '../store/editor'

export interface FieldContextValue {
  mode: 'edit' | 'public'
  store: EditorStore
  docKey: string
  /** The currently rendering block instance (edit mode); '' for top-level fields. */
  blockId: string
  /** Path prefix to this block's field values within the document. */
  blockPath: string
}

const FieldContext = createContext<FieldContextValue | null>(null)

export interface QuoinFieldProviderProps {
  mode: 'edit' | 'public'
  store: EditorStore
  docKey: string
  blockId?: string
  blockPath?: string
  children: ReactNode
}

export function QuoinFieldProvider({
  mode,
  store,
  docKey,
  blockId = '',
  blockPath = '',
  children,
}: QuoinFieldProviderProps) {
  const value = useMemo<FieldContextValue>(
    () => ({ mode, store, docKey, blockId, blockPath }),
    [mode, store, docKey, blockId, blockPath],
  )
  return <FieldContext.Provider value={value}>{children}</FieldContext.Provider>
}

export function useFieldContext(): FieldContextValue | null {
  return useContext(FieldContext)
}
