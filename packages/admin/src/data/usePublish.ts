import type { QuoinConfig } from '@quoin/core'
import { useState } from 'react'
import { useStore } from 'zustand'
import { useEditorStore } from '../store/AdminStoreContext'
import { useAdapter } from './AdapterContext'
import { buildChangeset } from './buildChangeset'
import { docStateKey } from './itemActions'
import { validatePending, type InvalidDocument } from './validatePending'

export type PublishStatus = 'idle' | 'publishing' | 'error' | 'blocked'

export interface PublishApi {
  pendingCount: number
  status: PublishStatus
  invalid: InvalidDocument[]
  publish: () => Promise<void>
  discardAll: () => void
}

export function usePublish(config: QuoinConfig): PublishApi {
  const store = useEditorStore()
  const adapter = useAdapter()
  const pendingCount = useStore(store, (s) => s.pendingKeys().length)
  const [status, setStatus] = useState<PublishStatus>('idle')
  const [invalid, setInvalid] = useState<InvalidDocument[]>([])

  const publish = async () => {
    const state = store.getState()
    const keys = state.pendingKeys()
    if (keys.length === 0) return
    const docStates = keys.map((k) => state.documents[k]).filter((d) => d !== undefined)
    const deletedKeys = state.deletedKeys
    const newKeys = state.newKeys
    const live = docStates.filter((d) => !deletedKeys.includes(docStateKey(d)))

    const problems = validatePending(config, live)
    if (problems.length > 0) {
      setInvalid(problems)
      setStatus('blocked')
      return
    }

    // Exclude items that were created then deleted without ever being committed —
    // they have no server-side representation so no op is needed.
    const toCommit = docStates.filter((d) => {
      const key = docStateKey(d)
      return !(newKeys.includes(key) && deletedKeys.includes(key))
    })

    setInvalid([])
    setStatus('publishing')
    try {
      await adapter.commit(buildChangeset(config, toCommit, deletedKeys))
      store.getState().markCommitted(keys)
      setStatus('idle')
    } catch {
      setStatus('error')
    }
  }

  const discardAll = () => {
    const state = store.getState()
    for (const key of state.pendingKeys()) state.discard(key)
  }

  return { pendingCount, status, invalid, publish, discardAll }
}
