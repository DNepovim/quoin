import type { Adapter } from '@quoin/core'
import { createContext, useContext, type ReactNode } from 'react'

const AdapterContext = createContext<Adapter | null>(null)

export interface AdapterProviderProps {
  adapter: Adapter
  children: ReactNode
}

export function AdapterProvider({ adapter, children }: AdapterProviderProps): ReactNode {
  return <AdapterContext.Provider value={adapter}>{children}</AdapterContext.Provider>
}

export function useAdapter(): Adapter {
  const adapter = useContext(AdapterContext)
  if (!adapter) {
    throw new Error('useAdapter must be used within an AdapterProvider')
  }
  return adapter
}
