import type { CollectionDef } from '@quoin/core'
import type { KeyboardEvent, ReactNode } from 'react'
import { createItem, deleteItem, duplicateItem, itemDocKey } from '../data/itemActions'
import { uniqueSlug } from '../data/slug'
import { useCollectionEntries } from '../data/useCollectionEntries'
import { cn } from '../lib/cn'
import { useEditorStore } from '../store/AdminStoreContext'

function columnsFor(def: CollectionDef): string[] {
  if (def.type === 'multiple' && def.list?.columns) return def.list.columns
  return Object.keys(def.fields)
}

function formatCell(value: unknown): string {
  if (value === undefined || value === null) return ''
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  return JSON.stringify(value)
}

export interface ListViewProps {
  collection: string
  def: CollectionDef
  onOpenItem?: (collection: string, slug: string) => void
}

export function ListView({ collection, def, onOpenItem }: ListViewProps): ReactNode {
  const store = useEditorStore()
  const load = useCollectionEntries(collection, def)
  const columns = columnsFor(def)
  const entries = load.status === 'ready' ? load.entries : []
  const takenSlugs = entries.map((e) => e.slug)

  const onNew = () => {
    const slug = uniqueSlug('untitled', takenSlugs)
    createItem(store, collection, def, slug)
    onOpenItem?.(collection, slug)
  }

  return (
    <section data-view="list" data-collection={collection}>
      <h1>{def.label}</h1>
      <button
        type="button"
        className="border-border bg-card mb-3 border px-3 py-1 font-mono text-sm"
        onClick={onNew}
        disabled={load.status !== 'ready'}
      >
        New {def.label}
      </button>
      {load.status === 'loading' ? <p data-loading>Loading…</p> : null}
      {load.status === 'error' ? (
        <p role="alert" className="text-destructive">
          {load.error}
        </p>
      ) : null}
      {load.status === 'ready' ? (
        <table className="w-full border-collapse">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c} className="border-border border-b px-3 py-1 text-left">
                  {def.fields[c]?.label ?? c}
                </th>
              ))}
              <th className="border-border border-b px-3 py-1" />
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 ? (
              <tr>
                <td
                  data-empty
                  colSpan={columns.length + 1}
                  className="bg-muted px-3 py-1 text-center"
                >
                  No items yet.
                </td>
              </tr>
            ) : (
              entries.map((entry) => {
                const open = () => onOpenItem?.(collection, entry.slug)
                return (
                  <tr
                    key={entry.slug}
                    data-item={entry.slug}
                    data-pending={entry.pending ? '' : undefined}
                    data-pending-delete={entry.deleted ? '' : undefined}
                    role="button"
                    tabIndex={0}
                    className={cn(
                      'bg-card cursor-pointer',
                      entry.deleted && 'line-through opacity-60',
                    )}
                    onClick={open}
                    onKeyDown={(e: KeyboardEvent<HTMLTableRowElement>) => {
                      if (e.key === 'Enter') open()
                    }}
                  >
                    {columns.map((c) => (
                      <td key={c} className="border-border border-b px-3 py-1">
                        {formatCell(entry.data[c])}
                        {c === columns[0] && entry.pending && !entry.deleted ? ' •' : ''}
                      </td>
                    ))}
                    <td className="border-border border-b px-3 py-1">
                      <button
                        type="button"
                        aria-label="Duplicate"
                        className="border-border bg-card border px-2 py-0.5 font-mono text-xs"
                        onClick={(e) => {
                          e.stopPropagation()
                          const slug = uniqueSlug(`${entry.slug}-copy`, takenSlugs)
                          duplicateItem(store, collection, def, slug, entry.data)
                          onOpenItem?.(collection, slug)
                        }}
                      >
                        Duplicate
                      </button>
                      {entry.deleted ? (
                        <button
                          type="button"
                          aria-label="Undo delete"
                          className="border-border bg-card ml-1 border px-2 py-0.5 font-mono text-xs"
                          onClick={(e) => {
                            e.stopPropagation()
                            store.getState().discard(itemDocKey(collection, entry.slug))
                          }}
                        >
                          Undo
                        </button>
                      ) : (
                        <button
                          type="button"
                          aria-label="Delete"
                          className="border-border bg-card ml-1 border px-2 py-0.5 font-mono text-xs"
                          onClick={(e) => {
                            e.stopPropagation()
                            deleteItem(store, collection, entry.slug)
                          }}
                        >
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      ) : null}
    </section>
  )
}
