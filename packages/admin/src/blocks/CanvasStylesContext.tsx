import { createContext, useContext, type ReactNode } from 'react'

const EMPTY: string[] = []
const CanvasStylesContext = createContext<string[]>(EMPTY)

export interface CanvasStylesProviderProps {
  styles?: string[]
  children: ReactNode
}

export function CanvasStylesProvider({
  styles = EMPTY,
  children,
}: CanvasStylesProviderProps): ReactNode {
  return <CanvasStylesContext.Provider value={styles}>{children}</CanvasStylesContext.Provider>
}

export function useCanvasStyles(): string[] {
  return useContext(CanvasStylesContext)
}
