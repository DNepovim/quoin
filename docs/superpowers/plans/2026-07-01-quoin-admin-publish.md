# Quoin Admin — Publish the Working Set Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the admin actually save: a single **Publish** commits the entire pending working set (every dirty document, across collections) to the adapter as one commit, blocked when any pending document is invalid; **Discard all** reverts pending edits.

**Architecture:** Build on the merged Zustand editor store (working set) and the read-only adapter layer. Add one store capability — `markCommitted(keys)` snapshots `data` into `baseData` so published docs become clean. In `@quoin/admin`: a pure `buildChangeset(config, docStates)` that serializes each dirty document to its resolved path (via `@quoin/core` `serializeDocument`/`resolveContentPath`), a pure `validatePending(config, docStates)` (via `validateDocument`), a `usePublish(config)` hook that gathers pending docs, validates, `adapter.commit`s, then marks committed, and a `PublishBar` shown atop the app content with the pending count, Publish, and Discard-all. Publish authorship (identity) and per-document pending markers / jump-to-bad-field are later slices.

**Tech Stack:** React 19, `@quoin/react` (editor store), `@quoin/core` (`serializeDocument`, `resolveContentPath`, `validateDocument`, `Changeset`, `Adapter`), `zustand` (`useStore`), Vitest 3 + jsdom + Testing Library 16, tsup, Tailwind v4.

## Global Constraints

- **ESM-only**; `verbatimModuleSyntax` on — split `import type`/`export type` from value imports/exports exactly.
- **`noUncheckedIndexedAccess`** on — guard every `Record` index (esp. `config.collections[name]`, `documents[key]`).
- **React 19**: hooks unconditional & top-level. In jsdom tests use Testing Library `fireEvent` and `await`/`findBy*` for anything that resolves after an async `adapter.commit`.
- **`useStore` selectors must return stable/primitive values** — never return a freshly-allocated array/object from a selector (infinite render). Select the pending **count** (a number); read the pending keys imperatively via `store.getState()` inside the publish action.
- **Publish is all-or-nothing and validation-gated (§6.2/§6.3):** one `adapter.commit` for the whole working set; if any pending doc is invalid, do NOT commit — surface which docs block. Never commit broken content.
- **TDD**: failing test first, watch it fail, implement minimally, watch it pass, commit. Each task ends green (test + typecheck + lint).
- **Conventional Commits**; **Changesets** — this slice versions **two** packages: `@quoin/react` (minor, the store method) and `@quoin/admin` (minor, the publish UI/logic).
- The editor store stays the single source of truth. The adapter is written **only** by Publish; a successful commit snapshots `baseData := data` so the working set clears.

---

## File Structure

New:

- `packages/admin/src/data/buildChangeset.ts` — `buildChangeset(config, docStates)` → `Changeset`.
- `packages/admin/src/data/validatePending.ts` — `validatePending(config, docStates)` → invalid entries.
- `packages/admin/src/data/usePublish.ts` — `usePublish(config)` → `{ pendingCount, status, invalid, publish, discardAll }`.
- `packages/admin/src/PublishBar.tsx` — the app-chrome publish bar.

Modified:

- `packages/react/src/store/editor.ts` — add `markCommitted(keys)` to `EditorState` + implementation (Task 1).
- `packages/admin/src/AdminApp.tsx` — render `<PublishBar config={config} />` above `<ViewRouter/>` (Task 6).
- `packages/admin/src/AdminApp.test.tsx` — publish end-to-end coverage (Task 6).
- `packages/admin/src/index.ts` — export the publish API (Task 7).

---

### Task 1: `markCommitted` on the editor store

**Files:**

- Modify: `packages/react/src/store/editor.ts`
- Test: `packages/react/src/store/editor.test.ts` (append to the existing suite)

**Interfaces:**

- Produces: `markCommitted: (keys: string[]) => void` on `EditorState` — for each key, sets that document's `baseData` to its current `data` (so `isDirty` returns false); unknown keys are ignored.

- [ ] **Step 1: Write the failing test** (append to `packages/react/src/store/editor.test.ts`)

```ts
describe('markCommitted', () => {
  it('snapshots data into baseData so the document is no longer dirty', () => {
    const store = createEditorStore()
    store.getState().open('home', {
      collection: 'home',
      data: { title: 'a' },
      baseData: { title: 'a' },
    })
    store.getState().setValue('home', 'title', 'b')
    expect(store.getState().isDirty('home')).toBe(true)

    store.getState().markCommitted(['home'])

    expect(store.getState().isDirty('home')).toBe(false)
    expect(store.getState().getValue('home', 'title')).toBe('b')
  })

  it('ignores unknown keys', () => {
    const store = createEditorStore()
    expect(() => store.getState().markCommitted(['nope'])).not.toThrow()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/react test -- editor`
Expected: FAIL — `markCommitted is not a function`.

- [ ] **Step 3: Implement** — add the method to the `EditorState` interface (after `discard`) and to the store body.

In the `EditorState` interface (after the `discard` line):

```ts
  markCommitted: (keys: string[]) => void
```

In the store implementation (after the `discard` implementation):

```ts
    markCommitted: (keys) =>
      set((s) => {
        const documents = { ...s.documents }
        for (const key of keys) {
          const doc = documents[key]
          if (doc) documents[key] = { ...doc, baseData: doc.data }
        }
        return { documents }
      }),
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/react test -- editor`
Expected: PASS.

- [ ] **Step 5: Full gate + changeset + commit**

Run: `pnpm --filter @quoin/react test && pnpm --filter @quoin/react typecheck && pnpm --filter @quoin/react lint`
Expected: all pass.

```bash
# .changeset/quoin-react-mark-committed.md → '"@quoin/react": minor'
# body: "editor store: add markCommitted(keys) to snapshot data into baseData after a successful publish"
git add packages/react/src/store/editor.ts packages/react/src/store/editor.test.ts .changeset
git commit -m "feat(react): add markCommitted to the editor store"
```

---

### Task 2: `buildChangeset`

**Files:**

- Create: `packages/admin/src/data/buildChangeset.ts`
- Test: `packages/admin/src/data/buildChangeset.test.ts`

**Interfaces:**

- Consumes: `QuoinConfig`, `Changeset`, `serializeDocument`, `resolveContentPath` from `@quoin/core`; `DocState` from `@quoin/react`.
- Produces: `function buildChangeset(config: QuoinConfig, docStates: DocState[]): Changeset` — one `{ op: 'write', path, content }` per doc whose collection exists in `config`; `path = resolveContentPath(collection, def, { slug, locale })`, `content = serializeDocument(data, def.format ?? 'json')`; `message = \`Update ${n} document(s)\``. Docs whose `collection`is not in`config.collections` are skipped.

- [ ] **Step 1: Write the failing test**

```ts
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
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- buildChangeset`
Expected: FAIL — `Failed to resolve import './buildChangeset'`.

- [ ] **Step 3: Implement**

```ts
import type { ChangeOp, Changeset, QuoinConfig } from '@quoin/core'
import { resolveContentPath, serializeDocument } from '@quoin/core'
import type { DocState } from '@quoin/react'

export function buildChangeset(config: QuoinConfig, docStates: DocState[]): Changeset {
  const changes: ChangeOp[] = []
  for (const doc of docStates) {
    const def = config.collections[doc.collection]
    if (!def) continue
    const path = resolveContentPath(doc.collection, def, { slug: doc.slug, locale: doc.locale })
    const content = serializeDocument(doc.data, def.format ?? 'json')
    changes.push({ op: 'write', path, content })
  }
  return { message: `Update ${changes.length} document(s)`, changes }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- buildChangeset`
Expected: PASS.

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/data/buildChangeset.ts packages/admin/src/data/buildChangeset.test.ts
git commit -m "feat(admin): serialize the working set into a changeset"
```

---

### Task 3: `validatePending`

**Files:**

- Create: `packages/admin/src/data/validatePending.ts`
- Test: `packages/admin/src/data/validatePending.test.ts`

**Interfaces:**

- Consumes: `QuoinConfig`, `FieldError`, `validateDocument` from `@quoin/core`; `DocState` from `@quoin/react`.
- Produces:
  - `interface InvalidDocument { collection: string; slug?: string; errors: FieldError[] }`
  - `function validatePending(config: QuoinConfig, docStates: DocState[]): InvalidDocument[]` — one entry per doc that fails `validateDocument(def, data)`; docs whose collection isn't in `config` are skipped; valid docs produce no entry.

- [ ] **Step 1: Write the failing test**

```ts
import { defineConfig } from '@quoin/core'
import type { DocState } from '@quoin/react'
import { describe, expect, it } from 'vitest'
import { validatePending } from './validatePending'

const config = defineConfig({
  collections: {
    home: {
      type: 'single',
      label: 'Home',
      fields: { title: { type: 'text', required: true } },
    },
  },
})

describe('validatePending', () => {
  it('returns no entries when every document is valid', () => {
    const docs: DocState[] = [{ collection: 'home', data: { title: 'Hi' }, baseData: {} }]
    expect(validatePending(config, docs)).toEqual([])
  })

  it('reports a document that fails its schema', () => {
    const docs: DocState[] = [{ collection: 'home', data: {}, baseData: {} }]
    const invalid = validatePending(config, docs)
    expect(invalid).toHaveLength(1)
    expect(invalid[0]).toMatchObject({ collection: 'home' })
    expect(invalid[0]!.errors.length).toBeGreaterThan(0)
  })

  it('skips documents whose collection is not in the config', () => {
    const docs: DocState[] = [{ collection: 'ghost', data: {}, baseData: {} }]
    expect(validatePending(config, docs)).toEqual([])
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- validatePending`
Expected: FAIL — `Failed to resolve import './validatePending'`.

- [ ] **Step 3: Implement**

```ts
import type { FieldError, QuoinConfig } from '@quoin/core'
import { validateDocument } from '@quoin/core'
import type { DocState } from '@quoin/react'

export interface InvalidDocument {
  collection: string
  slug?: string
  errors: FieldError[]
}

export function validatePending(config: QuoinConfig, docStates: DocState[]): InvalidDocument[] {
  const invalid: InvalidDocument[] = []
  for (const doc of docStates) {
    const def = config.collections[doc.collection]
    if (!def) continue
    const result = validateDocument(def, doc.data)
    if (!result.ok) {
      invalid.push({ collection: doc.collection, slug: doc.slug, errors: result.errors })
    }
  }
  return invalid
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- validatePending`
Expected: PASS.

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/data/validatePending.ts packages/admin/src/data/validatePending.test.ts
git commit -m "feat(admin): validate the pending working set"
```

---

### Task 4: `usePublish` hook

**Files:**

- Create: `packages/admin/src/data/usePublish.ts`
- Test: `packages/admin/src/data/usePublish.test.tsx`

**Interfaces:**

- Consumes: `useEditorStore` (`../store/AdminStoreContext`), `useAdapter` (`./AdapterContext`), `buildChangeset` (Task 2), `validatePending` (Task 3); `QuoinConfig` from `@quoin/core`; `InvalidDocument` (Task 3); `useStore` from `zustand`.
- Produces:
  - `type PublishStatus = 'idle' | 'publishing' | 'error' | 'blocked'`
  - `interface PublishApi { pendingCount: number; status: PublishStatus; invalid: InvalidDocument[]; publish: () => Promise<void>; discardAll: () => void }`
  - `function usePublish(config: QuoinConfig): PublishApi` — `pendingCount` is a reactive **number** selected from the store; `publish()` reads pending keys imperatively, validates (→ `status:'blocked'` + `invalid` when any fail, no commit), else `adapter.commit(buildChangeset(...))` then `markCommitted(keys)` (→ `status:'idle'`); a commit rejection → `status:'error'`. `discardAll()` discards every pending key.

- [ ] **Step 1: Write the failing test**

```tsx
import { createMemoryAdapter, defineConfig, parseDocument } from '@quoin/core'
import type { Adapter } from '@quoin/core'
import { createEditorStore } from '@quoin/react'
import type { EditorStore } from '@quoin/react'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { AdminStoreProvider } from '../store/AdminStoreContext'
import { AdapterProvider } from './AdapterContext'
import { usePublish } from './usePublish'

const config = defineConfig({
  collections: {
    home: {
      type: 'single',
      label: 'Home',
      fields: { title: { type: 'text', required: true } },
    },
  },
})

function wrapper(adapter: Adapter, store: EditorStore) {
  return ({ children }: { children: ReactNode }) => (
    <AdapterProvider adapter={adapter}>
      <AdminStoreProvider store={store}>{children}</AdminStoreProvider>
    </AdapterProvider>
  )
}

describe('usePublish', () => {
  it('commits the working set and clears pending on success', async () => {
    const adapter = createMemoryAdapter()
    const store = createEditorStore()
    store
      .getState()
      .open('home', { collection: 'home', data: { title: 'a' }, baseData: { title: 'a' } })
    store.getState().setValue('home', 'title', 'Published')

    const { result } = renderHook(() => usePublish(config), { wrapper: wrapper(adapter, store) })
    expect(result.current.pendingCount).toBe(1)

    await act(async () => {
      await result.current.publish()
    })

    await waitFor(() => expect(result.current.pendingCount).toBe(0))
    const raw = await adapter.read('content/home.json')
    expect(raw).not.toBeNull()
    expect(parseDocument(raw!, 'json')).toEqual({ title: 'Published' })
  })

  it('blocks publish when a pending document is invalid and does not commit', async () => {
    const adapter = createMemoryAdapter()
    const store = createEditorStore()
    store
      .getState()
      .open('home', { collection: 'home', data: { title: 'a' }, baseData: { title: 'a' } })
    store.getState().setValue('home', 'title', '') // required → invalid

    const { result } = renderHook(() => usePublish(config), { wrapper: wrapper(adapter, store) })
    await act(async () => {
      await result.current.publish()
    })

    expect(result.current.status).toBe('blocked')
    expect(result.current.invalid).toHaveLength(1)
    expect(await adapter.read('content/home.json')).toBeNull()
    expect(result.current.pendingCount).toBe(1)
  })

  it('discards all pending changes', () => {
    const store = createEditorStore()
    store
      .getState()
      .open('home', { collection: 'home', data: { title: 'a' }, baseData: { title: 'a' } })
    store.getState().setValue('home', 'title', 'b')

    const { result } = renderHook(() => usePublish(config), {
      wrapper: wrapper(createMemoryAdapter(), store),
    })
    act(() => {
      result.current.discardAll()
    })
    expect(result.current.pendingCount).toBe(0)
    expect(store.getState().getValue('home', 'title')).toBe('a')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- usePublish`
Expected: FAIL — `Failed to resolve import './usePublish'`.

- [ ] **Step 3: Implement**

```ts
import type { QuoinConfig } from '@quoin/core'
import { useState } from 'react'
import { useStore } from 'zustand'
import { useEditorStore } from '../store/AdminStoreContext'
import { useAdapter } from './AdapterContext'
import { buildChangeset } from './buildChangeset'
import { validatePending, type InvalidDocument } from './validatePending'

export type PublishStatus = 'idle' | 'publishing' | 'error' | 'blocked'

export interface PublishApi {
  pendingCount: number
  status: PublishStatus
  invalid: InvalidDocument[]
  publish: () => Promise<void>
  discardAll: () => void
}

export function usePublish(config: QuoinConfig): PublishApi {
  const store = useEditorStore()
  const adapter = useAdapter()
  const pendingCount = useStore(store, (s) => s.pendingKeys().length)
  const [status, setStatus] = useState<PublishStatus>('idle')
  const [invalid, setInvalid] = useState<InvalidDocument[]>([])

  const publish = async () => {
    const state = store.getState()
    const keys = state.pendingKeys()
    if (keys.length === 0) return
    const docStates = keys.map((k) => state.documents[k]).filter((d) => d !== undefined)

    const problems = validatePending(config, docStates)
    if (problems.length > 0) {
      setInvalid(problems)
      setStatus('blocked')
      return
    }

    setInvalid([])
    setStatus('publishing')
    try {
      await adapter.commit(buildChangeset(config, docStates))
      store.getState().markCommitted(keys)
      setStatus('idle')
    } catch {
      setStatus('error')
    }
  }

  const discardAll = () => {
    const state = store.getState()
    for (const key of state.pendingKeys()) state.discard(key)
  }

  return { pendingCount, status, invalid, publish, discardAll }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- usePublish`
Expected: PASS (commit-and-clear, blocked-no-commit, discard-all).

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/data/usePublish.ts packages/admin/src/data/usePublish.test.tsx
git commit -m "feat(admin): add usePublish working-set commit hook"
```

---

### Task 5: `PublishBar`

**Files:**

- Create: `packages/admin/src/PublishBar.tsx`
- Test: `packages/admin/src/PublishBar.test.tsx`

**Interfaces:**

- Consumes: `usePublish` (Task 4); `QuoinConfig` from `@quoin/core`.
- Produces: `function PublishBar(props: { config: QuoinConfig }): ReactNode` — a `data-publish-bar` bar with a `data-pending-count` label, a **Publish** button (disabled when `pendingCount === 0` or `status === 'publishing'`), a **Discard all** button (disabled when `pendingCount === 0`), a `role="alert"` listing blocking documents when `status === 'blocked'`, and a `role="alert"` on `status === 'error'`.

- [ ] **Step 1: Write the failing test**

```tsx
import { createMemoryAdapter, defineConfig } from '@quoin/core'
import type { Adapter } from '@quoin/core'
import { createEditorStore } from '@quoin/react'
import type { EditorStore } from '@quoin/react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AdapterProvider } from './data/AdapterContext'
import { PublishBar } from './PublishBar'
import { AdminStoreProvider } from './store/AdminStoreContext'

afterEach(cleanup)

const config = defineConfig({
  collections: {
    home: {
      type: 'single',
      label: 'Home',
      fields: { title: { type: 'text', required: true } },
    },
  },
})

function renderBar(adapter: Adapter, store: EditorStore) {
  render(
    <AdapterProvider adapter={adapter}>
      <AdminStoreProvider store={store}>
        <PublishBar config={config} />
      </AdminStoreProvider>
    </AdapterProvider>,
  )
}

function dirtyStore(title: string): EditorStore {
  const store = createEditorStore()
  store
    .getState()
    .open('home', { collection: 'home', data: { title: 'a' }, baseData: { title: 'a' } })
  store.getState().setValue('home', 'title', title)
  return store
}

describe('PublishBar', () => {
  it('shows the pending count and disables Publish when clean', () => {
    renderBar(createMemoryAdapter(), createEditorStore())
    expect(screen.getByText(/0 pending/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /publish/i })).toBeDisabled()
  })

  it('publishes the working set and resets the count', async () => {
    const adapter = createMemoryAdapter()
    renderBar(adapter, dirtyStore('Published'))
    expect(screen.getByText(/1 pending/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /publish/i }))
    await waitFor(() => expect(screen.getByText(/0 pending/i)).toBeInTheDocument())
    expect(await adapter.read('content/home.json')).not.toBeNull()
  })

  it('blocks publish and lists the offending document when invalid', async () => {
    const adapter = createMemoryAdapter()
    renderBar(adapter, dirtyStore('')) // required title empty
    fireEvent.click(screen.getByRole('button', { name: /publish/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/home/i)
    expect(await adapter.read('content/home.json')).toBeNull()
  })

  it('discards all pending changes', () => {
    renderBar(createMemoryAdapter(), dirtyStore('b'))
    fireEvent.click(screen.getByRole('button', { name: /discard all/i }))
    expect(screen.getByText(/0 pending/i)).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- PublishBar`
Expected: FAIL — `Failed to resolve import './PublishBar'`.

- [ ] **Step 3: Implement**

```tsx
import type { QuoinConfig } from '@quoin/core'
import type { ReactNode } from 'react'
import { usePublish } from './data/usePublish'

function docLabel(d: { collection: string; slug?: string }): string {
  return d.slug ? `${d.collection}/${d.slug}` : d.collection
}

export interface PublishBarProps {
  config: QuoinConfig
}

export function PublishBar({ config }: PublishBarProps): ReactNode {
  const { pendingCount, status, invalid, publish, discardAll } = usePublish(config)
  const noun = pendingCount === 1 ? 'change' : 'changes'

  return (
    <div
      data-publish-bar
      className="border-border mb-4 flex items-center gap-3 border-b px-3 py-2 font-mono text-sm"
    >
      <span data-pending-count>
        {pendingCount} pending {noun}
      </span>
      <button
        type="button"
        className="border-border bg-card border px-3 py-1"
        disabled={pendingCount === 0 || status === 'publishing'}
        onClick={() => {
          void publish()
        }}
      >
        {status === 'publishing' ? 'Publishing…' : 'Publish'}
      </button>
      <button
        type="button"
        className="border-border bg-card border px-3 py-1"
        disabled={pendingCount === 0}
        onClick={discardAll}
      >
        Discard all
      </button>
      {status === 'blocked' ? (
        <p role="alert" className="text-destructive">
          Cannot publish — fix: {invalid.map(docLabel).join(', ')}
        </p>
      ) : null}
      {status === 'error' ? (
        <p role="alert" className="text-destructive">
          Publish failed. Please try again.
        </p>
      ) : null}
    </div>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- PublishBar`
Expected: PASS (all four cases).

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/PublishBar.tsx packages/admin/src/PublishBar.test.tsx
git commit -m "feat(admin): add PublishBar for the working set"
```

---

### Task 6: Wire `PublishBar` into `AdminApp`

**Files:**

- Modify: `packages/admin/src/AdminApp.tsx`
- Modify: `packages/admin/src/AdminApp.test.tsx`

**Interfaces:**

- Consumes: `PublishBar` (Task 5).
- Produces: `AdminApp` renders `<PublishBar config={config} />` above `<ViewRouter/>` inside the shell.

- [ ] **Step 1: Add the end-to-end test to `AdminApp.test.tsx`**

`AdminApp` already provides the adapter + store. Add a test that edits a single document and publishes it end-to-end (reuse the existing `config`/`renderApp` from the prior slice; `home` already has a `title` field):

```tsx
it('publishes an edited document to the adapter', async () => {
  const adapter = createMemoryAdapter()
  renderApp(adapter)
  // open the single Home doc and edit it
  fireEvent.click(within(screen.getByRole('navigation')).getByText('Home'))
  const title = await screen.findByLabelText('Title')
  fireEvent.change(title, { target: { value: 'Committed' } })
  // the publish bar reflects the pending change and commits it
  expect(screen.getByText(/1 pending/i)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: /publish/i }))
  await waitFor(() => expect(screen.getByText(/0 pending/i)).toBeInTheDocument())
  expect(await adapter.read('content/home.json')).not.toBeNull()
})
```

(Add `waitFor` to the `@testing-library/react` import if missing.)

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- AdminApp`
Expected: FAIL — no `/1 pending/` text (PublishBar not rendered yet).

- [ ] **Step 3: Implement** — render `PublishBar` above `ViewRouter` in `AdminApp.tsx`. Add the import and wrap the children:

```tsx
import { PublishBar } from './PublishBar'
```

```tsx
<AdminStoreProvider>
  <AppShell items={items}>
    <PublishBar config={config} />
    <ViewRouter config={config} route={router.route} onOpenItem={router.openItem} />
  </AppShell>
</AdminStoreProvider>
```

- [ ] **Step 4: Run the affected tests to verify they pass**

Run: `pnpm --filter @quoin/admin test -- AdminApp`
Expected: PASS (existing tests + the new publish test).

- [ ] **Step 5: Full suite, typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: all pass.

```bash
git add packages/admin/src/AdminApp.tsx packages/admin/src/AdminApp.test.tsx
git commit -m "feat(admin): render the PublishBar in the app shell"
```

---

### Task 7: Barrel + full verification + changeset

**Files:**

- Modify: `packages/admin/src/index.ts`

**Interfaces:**

- Produces: public exports for the publish layer.

- [ ] **Step 1: Append to `packages/admin/src/index.ts`** (keep existing exports)

```ts
// Publish (working set → adapter commit)
export { PublishBar } from './PublishBar'
export type { PublishBarProps } from './PublishBar'
export { usePublish } from './data/usePublish'
export type { PublishApi, PublishStatus } from './data/usePublish'
export { buildChangeset } from './data/buildChangeset'
export { validatePending } from './data/validatePending'
export type { InvalidDocument } from './data/validatePending'
```

- [ ] **Step 2: Run the full package gate (both changed packages)**

Run: `pnpm --filter @quoin/react test && pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin build && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: all pass; `dist/index.js` + `dist/index.d.ts` + `dist/admin.css` produced.

- [ ] **Step 3: Run the workspace check (incl. frozen-lockfile sanity)**

Run: `pnpm check`
Expected: PASS across the workspace. Then run `pnpm install --frozen-lockfile` and confirm exit 0 (no dependency changes this slice). If Knip flags any new export as unused, confirm it's re-exported from `index.ts`.

- [ ] **Step 4: Add the admin changeset and commit**

```bash
# .changeset/quoin-admin-publish.md → '"@quoin/admin": minor'
# body: "admin publish: a single Publish commits the entire pending working set to the adapter as one commit (validation-blocked), with a pending-count bar and Discard all"
git add packages/admin/src/index.ts .changeset
git commit -m "feat(admin): expose the publish public API"
```

---

## Self-Review

**1. Spec coverage (§6.2 / §6.3):**

- Publish = commit the entire pending working set as one commit, immediately, no confirmation panel → `usePublish.publish` builds a single `Changeset` from all pending docs and calls `adapter.commit` once (Tasks 2, 4). ✓
- On success the working set clears → `markCommitted(keys)` snapshots `baseData := data` so `isDirty` flips false and the count resets (Tasks 1, 4). ✓
- Prominent pending indicator (count) in the app chrome → `PublishBar` `data-pending-count`, reactive via `useStore` count selector (Tasks 5, 6). ✓
- Discard reverts pending changes → `discardAll` uses the store's existing `discard` (Task 4). ✓
- Publish blocked while any pending document is invalid; surfaces the offending documents; never commits broken content → `validatePending` gate returns `status:'blocked'` + `invalid`, no commit (Tasks 3, 4, 5). ✓
- Storage honors per-collection `path`/`format`/i18n → `resolveContentPath` + `serializeDocument` (Task 2). ✓

**2. Placeholder scan:** No TBD/TODO. Blocked/error states are real, tested UI.

**3. Type/name consistency:** `markCommitted(keys: string[])` (Task 1) called by `usePublish` (Task 4). `buildChangeset(config, docStates)` / `validatePending(config, docStates)` (Tasks 2, 3) both take `DocState[]` (from `@quoin/react`) and are called by `usePublish` with `state.documents[k]` values (filtered non-undefined under `noUncheckedIndexedAccess`). `InvalidDocument` (Task 3) flows through `usePublish.invalid` (Task 4) into `PublishBar` (Task 5). `PublishApi`/`PublishStatus` (Task 4) consumed by `PublishBar`. `pendingCount` is a **number** selector (no fresh-array selector → no render loop). The `serializeDocument`/`parseDocument` round-trip is asserted in Task 2's test.

**Deferred (explicit, each a later slice):**

- **Publish authorship** — `Changeset.author` is left unset until the auth slice (Model 2 identity) wires an `AuthProvider`.
- **Per-document pending markers** in the sidebar and list views, a **pending list** to jump between dirty docs, and **jump-to-bad-field** on a blocked publish (§6.2/§6.3 refinements) — this slice surfaces the aggregate count + the blocking document identifiers only.
- **Per-document discard** UI (the store supports `discard(key)`; only Discard-all is surfaced now).
- **IndexedDB persistence** of the working set across refresh (§6.2) — the store is in-memory this slice.
- **Concurrency / stale-base** handling on a rejected push (§6.2 last-write-wins retry) — a commit rejection currently surfaces a generic error.
- **`draft` flag** toggling (§6) and the create/delete/duplicate list mutations (§6.4).
