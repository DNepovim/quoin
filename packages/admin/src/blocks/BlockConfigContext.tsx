import type { BlockConfig } from '@quoin/core'
import { createContext, useContext, type ReactNode } from 'react'

const EMPTY: Record<string, BlockConfig> = {}
const BlockConfigContext = createContext<Record<string, BlockConfig>>(EMPTY)

export interface BlockConfigProviderProps {
  configs?: Record<string, BlockConfig>
  children: ReactNode
}

export function BlockConfigProvider({
  configs = EMPTY,
  children,
}: BlockConfigProviderProps): ReactNode {
  return <BlockConfigContext.Provider value={configs}>{children}</BlockConfigContext.Provider>
}

export function useBlockConfigs(): Record<string, BlockConfig> {
  return useContext(BlockConfigContext)
}
