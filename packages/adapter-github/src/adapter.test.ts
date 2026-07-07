// packages/adapter-github/src/adapter.test.ts
import { describe, expect, it } from 'vitest'
import { createGitHubAdapter, type FetchLike, type FetchResponse } from './adapter'

function res(status: number, body: unknown, text = ''): FetchResponse {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
    text: () => Promise.resolve(text),
  }
}

/** A fake fetch that resolves `${method} ${path-after-baseUrl}` against `routes`. */
function mockFetch(routes: Record<string, FetchResponse>) {
  const calls: { url: string; init?: Parameters<FetchLike>[1] }[] = []
  const fn: FetchLike = (url, init) => {
    calls.push({ url, init })
    const key = `${init?.method ?? 'GET'} ${url.replace('https://api.github.com', '')}`
    const match = routes[key]
    if (!match) return Promise.resolve(res(404, { message: 'Not Found' }))
    return Promise.resolve(match)
  }
  return { fn, calls }
}

const opts = { owner: 'o', repo: 'r', token: 't', branch: 'main' }

describe('createGitHubAdapter read/list', () => {
  it('read returns the raw file text', async () => {
    const { fn, calls } = mockFetch({
      'GET /repos/o/r/contents/content/home.json?ref=main': res(200, {}, '{"title":"Hi"}'),
    })
    const adapter = createGitHubAdapter({ ...opts, fetch: fn })
    expect(await adapter.read('content/home.json')).toBe('{"title":"Hi"}')
    // sends auth + raw Accept
    expect(calls[0]?.init?.headers?.Authorization).toBe('Bearer t')
    expect(calls[0]?.init?.headers?.Accept).toBe('application/vnd.github.raw')
  })

  it('read returns null on 404', async () => {
    const { fn } = mockFetch({})
    const adapter = createGitHubAdapter({ ...opts, fetch: fn })
    expect(await adapter.read('missing.json')).toBeNull()
  })

  it('list returns file paths from a directory (files only)', async () => {
    const { fn } = mockFetch({
      'GET /repos/o/r/contents/content/posts?ref=main': res(200, [
        { type: 'file', path: 'content/posts/a.json' },
        { type: 'file', path: 'content/posts/b.json' },
        { type: 'dir', path: 'content/posts/nested' },
      ]),
    })
    const adapter = createGitHubAdapter({ ...opts, fetch: fn })
    expect(await adapter.list('content/posts')).toEqual([
      'content/posts/a.json',
      'content/posts/b.json',
    ])
  })

  it('list returns [] on 404', async () => {
    const { fn } = mockFetch({})
    const adapter = createGitHubAdapter({ ...opts, fetch: fn })
    expect(await adapter.list('content/empty')).toEqual([])
  })
})

describe('createGitHubAdapter commit', () => {
  it('creates one commit from writes + deletes and fast-forwards the ref', async () => {
    const { fn, calls } = mockFetch({
      'GET /repos/o/r/git/ref/heads/main': res(200, { object: { sha: 'head1' } }),
      'GET /repos/o/r/git/commits/head1': res(200, { tree: { sha: 'basetree1' } }),
      'POST /repos/o/r/git/blobs': res(201, { sha: 'blob1' }),
      'POST /repos/o/r/git/trees': res(201, { sha: 'tree2' }),
      'POST /repos/o/r/git/commits': res(201, { sha: 'commit2' }),
      'PATCH /repos/o/r/git/refs/heads/main': res(200, { object: { sha: 'commit2' } }),
    })
    const adapter = createGitHubAdapter({ ...opts, fetch: fn })
    const result = await adapter.commit({
      message: 'Update content',
      author: { name: 'Ed', email: 'ed@x.dev' },
      changes: [
        { op: 'write', path: 'content/home.json', content: '{"title":"Hi"}' },
        { op: 'delete', path: 'content/old.json' },
      ],
    })
    expect(result).toEqual({ commit: 'commit2' })

    // blob sent with utf-8 encoding
    const blobCall = calls.find((c) => c.url.endsWith('/git/blobs'))
    expect(JSON.parse(blobCall!.init!.body!)).toEqual({
      content: '{"title":"Hi"}',
      encoding: 'utf-8',
    })
    // tree: base_tree + a blob entry (write) and a null-sha entry (delete)
    const treeCall = calls.find((c) => c.url.endsWith('/git/trees'))
    expect(JSON.parse(treeCall!.init!.body!)).toEqual({
      base_tree: 'basetree1',
      tree: [
        { path: 'content/home.json', mode: '100644', type: 'blob', sha: 'blob1' },
        { path: 'content/old.json', mode: '100644', type: 'blob', sha: null },
      ],
    })
    // commit references the new tree + head parent + author
    const commitCall = calls.find((c) => c.url.endsWith('/git/commits'))
    expect(JSON.parse(commitCall!.init!.body!)).toEqual({
      message: 'Update content',
      tree: 'tree2',
      parents: ['head1'],
      author: { name: 'Ed', email: 'ed@x.dev' },
    })
    // ref fast-forwarded
    const refCall = calls.find((c) => c.init?.method === 'PATCH')
    expect(JSON.parse(refCall!.init!.body!)).toEqual({ sha: 'commit2' })
  })

  it('throws on an unsupported op (writeBinary)', async () => {
    const { fn } = mockFetch({
      'GET /repos/o/r/git/ref/heads/main': res(200, { object: { sha: 'head1' } }),
      'GET /repos/o/r/git/commits/head1': res(200, { tree: { sha: 'basetree1' } }),
    })
    const adapter = createGitHubAdapter({ ...opts, fetch: fn })
    await expect(
      adapter.commit({
        changes: [{ op: 'writeBinary', path: 'x.png', data: new Uint8Array([1]) }],
      }),
    ).rejects.toThrow(/unsupported/i)
  })
})
