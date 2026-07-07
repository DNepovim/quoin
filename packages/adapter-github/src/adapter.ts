// packages/adapter-github/src/adapter.ts
import type { Adapter, Changeset, CommitResult } from '@quoin/core'

export interface FetchInit {
  method?: string
  headers?: Record<string, string>
  body?: string
}
export interface FetchResponse {
  ok: boolean
  status: number
  text: () => Promise<string>
  json: () => Promise<unknown>
}
export type FetchLike = (url: string, init?: FetchInit) => Promise<FetchResponse>

export interface GitHubAdapterOptions {
  owner: string
  repo: string
  token: string
  branch?: string
  baseUrl?: string
  fetch?: FetchLike
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function encodePath(path: string): string {
  return path.split('/').map(encodeURIComponent).join('/')
}

export function createGitHubAdapter(options: GitHubAdapterOptions): Adapter {
  const { owner, repo, token } = options
  const branch = options.branch ?? 'main'
  const baseUrl = options.baseUrl ?? 'https://api.github.com'
  const doFetch = options.fetch ?? (globalThis.fetch as unknown as FetchLike)
  const repoPath = `/repos/${owner}/${repo}`

  async function api(
    method: string,
    path: string,
    init: { body?: unknown; accept?: string } = {},
  ): Promise<FetchResponse> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
      Accept: init.accept ?? 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    }
    if (init.body !== undefined) headers['Content-Type'] = 'application/json'
    return doFetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    })
  }

  async function json<T>(res: FetchResponse, context: string): Promise<T> {
    if (!res.ok) throw new Error(`GitHub ${context} failed: ${res.status}`)
    return (await res.json()) as T
  }

  return {
    async list(dir) {
      const res = await api('GET', `${repoPath}/contents/${encodePath(dir)}?ref=${branch}`)
      if (res.status === 404) return []
      const data = await json<unknown>(res, `list ${dir}`)
      if (!Array.isArray(data)) return []
      const paths: string[] = []
      for (const entry of data) {
        if (isRecord(entry) && entry.type === 'file' && typeof entry.path === 'string') {
          paths.push(entry.path)
        }
      }
      return paths
    },

    async read(path) {
      const res = await api('GET', `${repoPath}/contents/${encodePath(path)}?ref=${branch}`, {
        accept: 'application/vnd.github.raw',
      })
      if (res.status === 404) return null
      if (!res.ok) throw new Error(`GitHub read ${path} failed: ${res.status}`)
      return res.text()
    },

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    commit(_changeset: Changeset): Promise<CommitResult> {
      throw new Error('not implemented')
    },
  }
}
