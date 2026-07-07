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
  const doFetch = options.fetch ?? ((globalThis as Record<string, unknown>).fetch as FetchLike)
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

    async commit(changeset: Changeset): Promise<CommitResult> {
      const ref = await json<{ object: { sha: string } }>(
        await api('GET', `${repoPath}/git/ref/heads/${branch}`),
        'get ref',
      )
      const headSha = ref.object.sha
      const headCommit = await json<{ tree: { sha: string } }>(
        await api('GET', `${repoPath}/git/commits/${headSha}`),
        'get commit',
      )

      const tree: { path: string; mode: '100644'; type: 'blob'; sha: string | null }[] = []
      for (const change of changeset.changes) {
        if (change.op === 'write') {
          const blob = await json<{ sha: string }>(
            await api('POST', `${repoPath}/git/blobs`, {
              body: { content: change.content, encoding: 'utf-8' },
            }),
            'create blob',
          )
          tree.push({ path: change.path, mode: '100644', type: 'blob', sha: blob.sha })
        } else if (change.op === 'delete') {
          tree.push({ path: change.path, mode: '100644', type: 'blob', sha: null })
        } else {
          throw new Error(`GitHub adapter: unsupported op '${change.op}'`)
        }
      }

      const newTree = await json<{ sha: string }>(
        await api('POST', `${repoPath}/git/trees`, {
          body: { base_tree: headCommit.tree.sha, tree },
        }),
        'create tree',
      )

      const commitBody: Record<string, unknown> = {
        message: changeset.message ?? 'Update content',
        tree: newTree.sha,
        parents: [headSha],
      }
      if (changeset.author) {
        commitBody.author = { name: changeset.author.name, email: changeset.author.email }
      }
      const newCommit = await json<{ sha: string }>(
        await api('POST', `${repoPath}/git/commits`, { body: commitBody }),
        'create commit',
      )

      // Fast-forward the branch to the new commit. If this PATCH fails (e.g. a
      // non-fast-forward 422 from a concurrent push), the commit object above is
      // left unreferenced (an orphan GitHub GCs later) and we throw — the
      // repo-visible state is unchanged, but this is not a transactional rollback.
      await json<unknown>(
        await api('PATCH', `${repoPath}/git/refs/heads/${branch}`, {
          body: { sha: newCommit.sha },
        }),
        'update ref',
      )

      return { commit: newCommit.sha }
    },
  }
}
