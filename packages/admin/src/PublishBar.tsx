import type { QuoinConfig } from '@quoin/core'
import type { ReactNode } from 'react'
import { usePublish } from './data/usePublish'

function docLabel(d: { collection: string; slug?: string }): string {
  return d.slug ? `${d.collection}/${d.slug}` : d.collection
}

export interface PublishBarProps {
  config: QuoinConfig
}

export function PublishBar({ config }: PublishBarProps): ReactNode {
  const { pendingCount, status, invalid, publish, discardAll } = usePublish(config)
  const noun = pendingCount === 1 ? 'change' : 'changes'

  return (
    <div
      data-publish-bar
      className="border-border mb-4 flex items-center gap-3 border-b px-3 py-2 font-mono text-sm"
    >
      <span data-pending-count>
        {pendingCount} pending {noun}
      </span>
      <button
        type="button"
        className="border-border bg-card border px-3 py-1"
        disabled={pendingCount === 0 || status === 'publishing'}
        onClick={() => {
          void publish()
        }}
      >
        {status === 'publishing' ? 'Publishing…' : 'Publish'}
      </button>
      <button
        type="button"
        className="border-border bg-card border px-3 py-1"
        disabled={pendingCount === 0}
        onClick={discardAll}
      >
        Discard all
      </button>
      {status === 'blocked' ? (
        <p role="alert" className="text-destructive">
          Cannot publish — fix: {invalid.map(docLabel).join(', ')}
        </p>
      ) : null}
      {status === 'error' ? (
        <p role="alert" className="text-destructive">
          Publish failed. Please try again.
        </p>
      ) : null}
    </div>
  )
}
