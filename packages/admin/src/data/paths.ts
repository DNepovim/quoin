import type { CollectionDef } from '@quoin/core'

/** Directory that holds a collection's document/item files. */
export function collectionListDir(name: string, def: CollectionDef, locale?: string): string {
  const base = def.path ?? `content/${name}`
  return def.i18n && locale ? `${base}/${locale}` : base
}

/** The slug (filename without `.json`/`.mdx`) for a file path under `dir`. */
export function slugFromFilePath(path: string, dir: string): string {
  const prefix = dir.endsWith('/') ? dir : `${dir}/`
  const rest = path.startsWith(prefix) ? path.slice(prefix.length) : path
  return rest.replace(/\.(json|mdx)$/, '')
}
