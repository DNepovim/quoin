import type { CollectionDef } from './types'

export interface PathOpts {
  slug?: string
  locale?: string
}

/** Resolve the on-disk path for a collection document (spec §6). */
export function resolveContentPath(name: string, def: CollectionDef, opts: PathOpts = {}): string {
  const base = def.path ?? `content/${name}`
  const ext = def.format === 'mdx' ? 'mdx' : 'json'

  if (def.type === 'single') {
    return def.i18n && opts.locale ? `${base}/${opts.locale}.${ext}` : `${base}.${ext}`
  }

  const slug = opts.slug ?? ''
  return def.i18n && opts.locale
    ? `${base}/${opts.locale}/${slug}.${ext}`
    : `${base}/${slug}.${ext}`
}
