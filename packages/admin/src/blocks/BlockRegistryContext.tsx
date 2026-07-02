import type { BlockRegistry } from '@quoin/react'
import { createContext, useContext, type ReactNode } from 'react'

const BlockRegistryContext = createContext<BlockRegistry>({})

export interface BlockRegistryProviderProps {
  registry?: BlockRegistry
  children: ReactNode
}

export function BlockRegistryProvider({
  registry = {},
  children,
}: BlockRegistryProviderProps): ReactNode {
  return <BlockRegistryContext.Provider value={registry}>{children}</BlockRegistryContext.Provider>
}

export function useBlockRegistry(): BlockRegistry {
  return useContext(BlockRegistryContext)
}
