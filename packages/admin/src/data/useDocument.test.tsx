import { createMemoryAdapter } from '@quoin/core'
import type { Adapter, CollectionDef } from '@quoin/core'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { AdapterProvider } from './AdapterContext'
import { useDocument } from './useDocument'

const home: CollectionDef = { type: 'single', label: 'Home', fields: {} }

function wrapper(adapter: Adapter) {
  return ({ children }: { children: ReactNode }) => (
    <AdapterProvider adapter={adapter}>{children}</AdapterProvider>
  )
}

describe('useDocument', () => {
  it('reads and parses an existing single document', async () => {
    const adapter = createMemoryAdapter({ 'content/home.json': JSON.stringify({ title: 'Hi' }) })
    const { result } = renderHook(() => useDocument('home', home), { wrapper: wrapper(adapter) })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current).toEqual({ status: 'ready', data: { title: 'Hi' } })
  })

  it('resolves to ready with undefined data when the file is missing', async () => {
    const { result } = renderHook(() => useDocument('home', home), {
      wrapper: wrapper(createMemoryAdapter()),
    })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current).toEqual({ status: 'ready', data: undefined })
  })

  it('resolves to error when the content cannot be parsed', async () => {
    const adapter = createMemoryAdapter({ 'content/home.json': '{ not json' })
    const { result } = renderHook(() => useDocument('home', home), { wrapper: wrapper(adapter) })
    await waitFor(() => expect(result.current.status).toBe('error'))
  })
})
