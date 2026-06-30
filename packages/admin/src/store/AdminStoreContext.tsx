import { createEditorStore, type EditorStore } from '@quoin/react'
import { createContext, useContext, useState, type ReactNode } from 'react'

const AdminStoreContext = createContext<EditorStore | null>(null)

export interface AdminStoreProviderProps {
  store?: EditorStore
  children: ReactNode
}

export function AdminStoreProvider({ store, children }: AdminStoreProviderProps): ReactNode {
  const [created] = useState<EditorStore>(() => store ?? createEditorStore())
  return <AdminStoreContext.Provider value={created}>{children}</AdminStoreContext.Provider>
}

export function useEditorStore(): EditorStore {
  const store = useContext(AdminStoreContext)
  if (!store) {
    throw new Error('useEditorStore must be used within an AdminStoreProvider')
  }
  return store
}
