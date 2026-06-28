import { describe, expect, it } from 'vitest'
import { createMemoryAdapter } from './memory'

describe('createMemoryAdapter', () => {
  it('commit writes are readable', async () => {
    const a = createMemoryAdapter()
    await a.commit({ changes: [{ op: 'write', path: 'content/a.json', content: '{"x":1}' }] })
    expect(await a.read('content/a.json')).toBe('{"x":1}')
    expect(await a.read('content/missing.json')).toBeNull()
  })

  it('list returns files under a directory prefix', async () => {
    const a = createMemoryAdapter()
    await a.commit({
      changes: [
        { op: 'write', path: 'content/blog/a.json', content: '1' },
        { op: 'write', path: 'content/blog/b.json', content: '2' },
        { op: 'write', path: 'content/home.json', content: '3' },
      ],
    })
    expect((await a.list('content/blog')).sort()).toEqual([
      'content/blog/a.json',
      'content/blog/b.json',
    ])
  })

  it('delete removes a file and each commit returns a distinct id', async () => {
    const a = createMemoryAdapter()
    const first = await a.commit({ changes: [{ op: 'write', path: 'x.json', content: '1' }] })
    const second = await a.commit({ changes: [{ op: 'delete', path: 'x.json' }] })
    expect(await a.read('x.json')).toBeNull()
    expect(first.commit).not.toBe(second.commit)
  })
})
