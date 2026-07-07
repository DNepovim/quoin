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
