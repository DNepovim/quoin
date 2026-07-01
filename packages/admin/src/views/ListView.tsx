import type { CollectionDef } from '@quoin/core'
import type { KeyboardEvent, ReactNode } from 'react'
import { useCollectionItems } from '../data/useCollectionItems'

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
  const load = useCollectionItems(collection, def)
  const columns = columnsFor(def)

  return (
    <section data-view="list" data-collection={collection}>
      <h1>{def.label}</h1>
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
            </tr>
          </thead>
          <tbody>
            {load.items.length === 0 ? (
              <tr>
                <td
                  data-empty
                  colSpan={columns.length || 1}
                  className="bg-muted px-3 py-1 text-center"
                >
                  No items yet.
                </td>
              </tr>
            ) : (
              load.items.map((item) => {
                const open = () => onOpenItem?.(collection, item.slug)
                return (
                  <tr
                    key={item.slug}
                    data-item={item.slug}
                    role="button"
                    tabIndex={0}
                    className="bg-card cursor-pointer"
                    onClick={open}
                    onKeyDown={(e: KeyboardEvent<HTMLTableRowElement>) => {
                      if (e.key === 'Enter') open()
                    }}
                  >
                    {columns.map((c) => (
                      <td key={c} className="border-border border-b px-3 py-1">
                        {formatCell(item.data[c])}
                      </td>
                    ))}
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
