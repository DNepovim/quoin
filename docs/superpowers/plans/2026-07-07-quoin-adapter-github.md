# Quoin — GitHub Adapter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement `@quoin/adapter-github` — a real `Adapter` that reads/lists content from a GitHub repo and commits the whole working set as **one** git commit, so Quoin can persist to an actual repository (usable browser-side with a token; server/OAuth are later slices).

**Architecture:** `createGitHubAdapter(options)` returns the `@quoin/core` `Adapter`. `read`/`list` use the GitHub **Contents API** (`read` requests the `raw` media type → plain text, no base64 decode; `list` reads the JSON directory listing and returns file paths). `commit` uses the **Git Data API** to make a single atomic commit: get ref → get base tree → create a blob per write → create a tree (with `sha:null` entries for deletes) → create a commit → fast-forward the branch ref. HTTP is injected as a structural `FetchLike` (the base tsconfig has no DOM lib), so tests drive it with a fake fetch — no network.

**Tech Stack:** TypeScript (strict, `verbatimModuleSyntax`, `noUncheckedIndexedAccess`, ES2022 lib — no DOM), `@quoin/core` (`Adapter`/`Changeset`/`ChangeOp`/`CommitResult` types), Vitest 3 (node env, mocked fetch), tsup.

## Global Constraints

- **ESM-only**; `verbatimModuleSyntax` on — split `import type` from value imports exactly.
- **`noUncheckedIndexedAccess`** on — guard array/record indexing; validate untrusted API JSON before use (`isRecord`, `Array.isArray`, `typeof` checks).
- **No DOM lib** — do NOT rely on global `fetch`/`Response`/`RequestInit` types. Define a minimal structural `FetchLike`/`FetchResponse`/`FetchInit`; default to `globalThis.fetch as unknown as FetchLike`. Tests always inject `fetch`.
- **One commit per `commit()`** — the Git Data sequence produces a single commit; never one-PUT-per-file (that would be N commits).
- **Endpoint exactness:** GET a single ref is `GET /repos/{o}/{r}/git/ref/heads/{branch}` (singular `ref`); updating it is `PATCH /repos/{o}/{r}/git/refs/heads/{branch}` (plural `refs`). Blob content is sent with `encoding: 'utf-8'` (no base64). Delete = a tree entry `{ path, mode: '100644', type: 'blob', sha: null }`.
- **TDD**: failing test first, watch it fail, implement minimally, watch it pass, commit. Each task ends green (test + typecheck + lint).
- **Conventional Commits**; **Changesets** (one `@quoin/adapter-github` minor).

---

## File Structure

- `packages/adapter-github/package.json` — add `@quoin/core` dependency (Task 1).
- `packages/adapter-github/src/adapter.ts` — `createGitHubAdapter` + the `FetchLike`/options types (Tasks 1–2).
- `packages/adapter-github/src/adapter.test.ts` — mocked-fetch tests (Tasks 1–2).
- `packages/adapter-github/src/index.ts` — barrel (replaces the stub `version`) (Task 3).
- `packages/adapter-github/src/index.test.ts` — updated barrel test (Task 3).

---

### Task 1: Options, client, `read` + `list`

**Files:**

- Modify: `packages/adapter-github/package.json`
- Create: `packages/adapter-github/src/adapter.ts`
- Test: `packages/adapter-github/src/adapter.test.ts`

**Interfaces:**

- Consumes: `Adapter`, `Changeset`, `CommitResult` (types) from `@quoin/core`.
- Produces:
  - `interface FetchInit { method?: string; headers?: Record<string, string>; body?: string }`
  - `interface FetchResponse { ok: boolean; status: number; text: () => Promise<string>; json: () => Promise<unknown> }`
  - `type FetchLike = (url: string, init?: FetchInit) => Promise<FetchResponse>`
  - `interface GitHubAdapterOptions { owner: string; repo: string; token: string; branch?: string; baseUrl?: string; fetch?: FetchLike }`
  - `function createGitHubAdapter(options: GitHubAdapterOptions): Adapter` — `read`/`list` implemented; `commit` throws `not implemented` (Task 2 fills it).

- [ ] **Step 1: Add the `@quoin/core` dependency** to `packages/adapter-github/package.json` (add a `dependencies` block):

```jsonc
  "dependencies": {
    "@quoin/core": "workspace:*"
  },
```

Run `pnpm install` and confirm `pnpm install --frozen-lockfile` exits 0 (lockfile updated + committable).

- [ ] **Step 2: Write the failing test**

```ts
// packages/adapter-github/src/adapter.test.ts
import { describe, expect, it, vi } from 'vitest'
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
```

- [ ] **Step 3: Run test to verify it fails**

Run: `pnpm --filter @quoin/adapter-github test -- adapter`
Expected: FAIL — `Failed to resolve import './adapter'`.

- [ ] **Step 4: Implement `adapter.ts`** (`commit` throws for now)

```ts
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
```

- [ ] **Step 5: Run test to verify it passes**

Run: `pnpm --filter @quoin/adapter-github test -- adapter`
Expected: PASS (read raw + null; list files-only + []).

- [ ] **Step 6: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/adapter-github typecheck && pnpm --filter @quoin/adapter-github lint`
Expected: both pass.

```bash
git add packages/adapter-github/package.json pnpm-lock.yaml packages/adapter-github/src/adapter.ts packages/adapter-github/src/adapter.test.ts
git commit -m "feat(adapter-github): read + list over the GitHub Contents API"
```

---

### Task 2: `commit` — one atomic commit via the Git Data API

**Files:**

- Modify: `packages/adapter-github/src/adapter.ts`
- Modify: `packages/adapter-github/src/adapter.test.ts`

**Interfaces:**

- Produces: `commit(changeset)` performs get-ref → get-commit → create-blob(s) → create-tree → create-commit → patch-ref and returns `{ commit: <newCommitSha> }`. `write` ops → utf-8 blobs; `delete` ops → `sha: null` tree entries; any other op (`writeBinary`) throws.

- [ ] **Step 1: Add the commit test**

```ts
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @quoin/adapter-github test -- adapter`
Expected: FAIL — `commit` throws `not implemented`.

- [ ] **Step 3: Implement `commit`** — replace the placeholder `commit` with:

```ts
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

      await json<unknown>(
        await api('PATCH', `${repoPath}/git/refs/heads/${branch}`, { body: { sha: newCommit.sha } }),
        'update ref',
      )

      return { commit: newCommit.sha }
    },
```

Remove the now-unused `eslint-disable` comment and the placeholder signature.

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm --filter @quoin/adapter-github test -- adapter`
Expected: PASS (one-commit sequence + unsupported-op throw).

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/adapter-github typecheck && pnpm --filter @quoin/adapter-github lint`
Expected: both pass.

```bash
git add packages/adapter-github/src/adapter.ts packages/adapter-github/src/adapter.test.ts
git commit -m "feat(adapter-github): commit the working set as one git commit"
```

---

### Task 3: Barrel + full verification + changeset

**Files:**

- Modify: `packages/adapter-github/src/index.ts`
- Modify: `packages/adapter-github/src/index.test.ts`

**Interfaces:**

- Produces: the package's public API — `createGitHubAdapter` + its option/fetch types.

- [ ] **Step 1: Replace the stub barrel** `packages/adapter-github/src/index.ts`:

```ts
export { createGitHubAdapter } from './adapter'
export type { GitHubAdapterOptions, FetchLike, FetchInit, FetchResponse } from './adapter'
```

- [ ] **Step 2: Replace the stub barrel test** `packages/adapter-github/src/index.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { createGitHubAdapter } from './index'

describe('@quoin/adapter-github', () => {
  it('exposes createGitHubAdapter', () => {
    expect(typeof createGitHubAdapter).toBe('function')
  })
})
```

- [ ] **Step 3: Run the full package gate**

Run: `pnpm --filter @quoin/adapter-github test && pnpm --filter @quoin/adapter-github build && pnpm --filter @quoin/adapter-github typecheck && pnpm --filter @quoin/adapter-github lint`
Expected: all pass; `dist/index.js` + `dist/index.d.ts` produced.

- [ ] **Step 4: Run the workspace check**

Run: `pnpm check`
Expected: PASS. Then `pnpm install --frozen-lockfile` exit 0. If Knip flags exports as unused, confirm they're re-exported from `index.ts` (entry exports aren't reported). (If `pnpm check` fails ONLY on prettier `format:check` of a `docs/superpowers/plans/` markdown, note it — treat the code gate as passing.)

- [ ] **Step 5: Add a changeset and commit**

```bash
# .changeset/quoin-adapter-github.md → '"@quoin/adapter-github": minor'
# body: "adapter-github: a GitHub-backed Adapter — read/list via the Contents API and commit the whole working set as one atomic commit via the Git Data API (write + delete ops); HTTP is injectable for testing"
git add packages/adapter-github/src/index.ts packages/adapter-github/src/index.test.ts .changeset
git commit -m "feat(adapter-github): expose createGitHubAdapter"
```

---

## Self-Review

**1. Spec coverage (§7 Git & adapters):**

- The `Adapter` interface (`list`/`read`/`commit`) is implemented against a real backend (GitHub) — the storage seam the whole product is built on. ✓
- `commit` is a **single** git commit for the entire changeset (working-set → one Publish → one commit), matching §6.2. ✓
- Per-collection `path`/`format` are honored upstream (paths come from `resolveContentPath` in the changeset); the adapter is path-agnostic. ✓

**2. Placeholder scan:** No TBD/TODO. `writeBinary` throws a clear "unsupported" error (media isn't wired yet) — an explicit, tested boundary, not a silent gap.

**3. Type/name consistency:** `createGitHubAdapter(options): Adapter` returns the exact `@quoin/core` `Adapter` shape (`list`/`read`/`commit`), so it's a drop-in for `createMemoryAdapter` everywhere (`AdapterProvider`, `AdminApp` `adapter` prop). `FetchLike`/`FetchResponse`/`FetchInit` are structural (no DOM dependency). `Changeset`/`ChangeOp` op discrimination (`write`/`delete`/`writeBinary`) handled exhaustively.

**Deferred (explicit, each a later slice):**

- **`@quoin/server` + Model 2 auth** (GitHub App / OAuth token exchange) — this adapter takes a token directly; a server that mints/holds tokens and the sign-in flow are separate.
- **Demo wiring** — the running demo stays on the localStorage adapter (a real GitHub demo needs the user's token + repo); a usage snippet is provided in the handoff.
- **`writeBinary`/media** (base64 blobs), **recursive `list`** (Git Trees API for nested dirs), pagination for large directories, and **stale-ref retry** on a rejected fast-forward (§6.2 concurrency).
