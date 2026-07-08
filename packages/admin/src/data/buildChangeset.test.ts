import { defineConfig, parseDocument } from '@quoin/core'
import type { DocState } from '@quoin/react'
import { describe, expect, it } from 'vitest'
import { buildChangeset } from './buildChangeset'

const config = defineConfig({
  collections: {
    home: { type: 'single', label: 'Home', fields: { title: { type: 'text' } } },
    posts: {
      type: 'multiple',
      label: 'Blog',
      slug: { from: 'title' },
      fields: { title: { type: 'text' } },
    },
  },
})

describe('buildChangeset', () => {
  it('writes a single document to its resolved path as JSON', () => {
    const docs: DocState[] = [{ collection: 'home', data: { title: 'Hi' }, baseData: {} }]
    const cs = buildChangeset(config, docs)
    expect(cs.changes).toHaveLength(1)
    const change = cs.changes[0]!
    expect(change).toMatchObject({ op: 'write', path: 'content/home.json' })
    if (change.op !== 'write') throw new Error('expected write')
    expect(parseDocument(change.content, 'json')).toEqual({ title: 'Hi' })
    expect(cs.message).toBe('Update 1 document(s)')
  })

  it('writes a multiple-collection item under its slug', () => {
    const docs: DocState[] = [
      { collection: 'posts', slug: 'hello', data: { title: 'Hello' }, baseData: {} },
    ]
    const cs = buildChangeset(config, docs)
    expect(cs.changes[0]).toMatchObject({ op: 'write', path: 'content/posts/hello.json' })
  })

  it('skips documents whose collection is not in the config', () => {
    const docs: DocState[] = [{ collection: 'ghost', data: {}, baseData: {} }]
    expect(buildChangeset(config, docs).changes).toHaveLength(0)
  })

  it('emits a delete op for deleted keys', () => {
    const docs: DocState[] = [
      { collection: 'posts', slug: 'gone', data: {}, baseData: {} },
      { collection: 'posts', slug: 'kept', data: { title: 'Kept' }, baseData: {} },
    ]
    const cs = buildChangeset(config, docs, ['posts/gone'])
    expect(cs.changes).toContainEqual({ op: 'delete', path: 'content/posts/gone.json' })
    expect(cs.changes).toContainEqual(
      expect.objectContaining({ op: 'write', path: 'content/posts/kept.json' }),
    )
  })
})
