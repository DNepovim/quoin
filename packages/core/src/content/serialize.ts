import matter from 'gray-matter'
import type { ContentFormat } from '../collections/types'

export interface SerializeOpts {
  /** Which key holds the markdown body for MDX (default `body`). */
  bodyKey?: string
}

export type DocumentData = Record<string, unknown>

export function serializeDocument(
  data: DocumentData,
  format: ContentFormat,
  opts: SerializeOpts = {},
): string {
  if (format === 'json') {
    return `${JSON.stringify(data, null, 2)}\n`
  }
  const bodyKey = opts.bodyKey ?? 'body'
  const { [bodyKey]: body, ...frontmatter } = data
  return matter.stringify(typeof body === 'string' ? body : '', frontmatter)
}

export function parseDocument(
  raw: string,
  format: ContentFormat,
  opts: SerializeOpts = {},
): DocumentData {
  if (format === 'json') {
    return JSON.parse(raw) as DocumentData
  }
  // Note: gray-matter's `matter.stringify` appends a trailing newline to the
  // body. We trim the parsed content so that MDX round-trips are stable
  // regardless of trailing whitespace introduced by the serializer.
  const bodyKey = opts.bodyKey ?? 'body'
  const parsed = matter(raw)
  return { ...parsed.data, [bodyKey]: parsed.content.trim() }
}
