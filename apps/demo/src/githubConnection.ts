import { createGitHubAdapter } from '@quoin/adapter-github'
import type { Adapter } from '@quoin/core'
import { createLocalStorageAdapter } from './localStorageAdapter'

/** A saved GitHub connection for the demo (token lives in localStorage — demo-only). */
export interface GitHubConnection {
  owner: string
  repo: string
  branch: string
  token: string
}

const KEY = 'quoin-demo:github'

/** Load a complete saved connection, or null. Missing owner/repo/token → null. */
export function loadConnection(): GitHubConnection | null {
  const raw = localStorage.getItem(KEY)
  if (!raw) return null
  try {
    const c = JSON.parse(raw) as Partial<GitHubConnection>
    if (c.owner && c.repo && c.token) {
      return { owner: c.owner, repo: c.repo, branch: c.branch || 'main', token: c.token }
    }
  } catch {
    /* fall through */
  }
  return null
}

export function saveConnection(connection: GitHubConnection): void {
  localStorage.setItem(KEY, JSON.stringify(connection))
}

export function clearConnection(): void {
  localStorage.removeItem(KEY)
}

/** GitHub adapter when connected; otherwise the seeded localStorage adapter. */
export function resolveAdapter(
  connection: GitHubConnection | null,
  seed: Record<string, string>,
): Adapter {
  if (connection) {
    return createGitHubAdapter({
      owner: connection.owner,
      repo: connection.repo,
      branch: connection.branch,
      token: connection.token,
    })
  }
  return createLocalStorageAdapter(seed)
}
