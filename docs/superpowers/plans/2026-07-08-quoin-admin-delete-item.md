# Quoin Admin — Delete List Items Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let editors delete a `multiple`-collection item from the list — staged into the working set (row marked, undoable) and committed as a `{ op: 'delete' }` on Publish.

**Architecture:** A staged deletion is tracked in the editor store's new `deletedKeys` (alongside `newKeys`): a deleted doc is pending, validation skips it, and `buildChangeset` emits a `delete` op (not a write). `deleteItem` opens a minimal placeholder docState (carrying `collection`/`slug` so the path resolves) and flags it deleted. `useCollectionEntries` marks a deleted entry `deleted: true` while **keeping the adapter's display data** (so the struck-through row still shows its content). `ListView` gets a per-row **Delete** ⟷ **Undo** toggle. Publish commits deletes + writes in one commit; `markCommitted` drops deleted docs from the store.

**Tech Stack:** React 19, `@quoin/react` (editor store), `@quoin/core` (`Adapter`/`Changeset`/`resolveContentPath`), the admin data hooks, Vitest 3 + jsdom + Testing Library 16, tsup.

## Global Constraints

- **ESM-only**; `verbatimModuleSyntax` on — split `import type` from value imports exactly.
- **`noUncheckedIndexedAccess`** on — guard `documents[key]`, array indexing.
- **React 19**: hooks unconditional & top-level. Tests use `fireEvent`/`waitFor`; the list is admin chrome (query via `screen`).
- **Working-set semantics:** a deletion is a pending doc via `deletedKeys`; Publish emits `{ op: 'delete', path }`; `discard` un-stages it; `markCommitted` removes the doc entirely. A deleted item is NOT validated (its data is irrelevant) and does NOT block Publish.
- **TDD**: failing test first, watch it fail, implement minimally, watch it pass, commit. Each task ends green (test + typecheck + lint).
- **Conventional Commits**; **Changesets** — versions `@quoin/react` (minor, deletion tracking) + `@quoin/admin` (minor). Demo app is private → no changeset.

---

## File Structure

Modified:

- `packages/react/src/store/editor.ts` — `deletedKeys` + `markDeleted`; `isDirty`/`discard`/`markCommitted` honor it (Task 1).
- `packages/admin/src/data/itemActions.ts` — `docStateKey` + `deleteItem` (Task 2).
- `packages/admin/src/data/buildChangeset.ts` — `deletedKeys` param → `delete` ops (Task 3).
- `packages/admin/src/data/usePublish.ts` — skip-validate deleted, pass `deletedKeys` (Task 3).
- `packages/admin/src/data/useCollectionEntries.ts` — `deleted` flag, keep adapter data (Task 4).
- `packages/admin/src/views/ListView.tsx` — per-row Delete/Undo + `data-pending-delete` (Task 5).
- Test files alongside each; `packages/admin/src/index.ts` barrel (Task 6).

---

### Task 1: Deletion tracking in the editor store

**Files:**

- Modify: `packages/react/src/store/editor.ts`
- Test: `packages/react/src/store/editor.test.ts` (append)

**Interfaces:**

- Produces on `EditorState`: `deletedKeys: string[]`; `markDeleted: (key: string) => void`. `isDirty(key)` true when key in `deletedKeys`. `discard(key)` removes a deleted (or new) doc + its flags. `markCommitted(keys)` removes deleted docs from `documents` and clears both `newKeys`/`deletedKeys` for those keys.

- [ ] **Step 1: Write the failing test** (append)

```ts
describe('markDeleted / deletion tracking', () => {
  function opened() {
    const store = createEditorStore()
    store.getState().open('posts/hello', {
      collection: 'posts',
      slug: 'hello',
      data: { title: 'Hello' },
      baseData: { title: 'Hello' },
    })
    return store
  }

  it('a deleted doc is dirty and pending', () => {
    const store = opened()
    store.getState().markDeleted('posts/hello')
    expect(store.getState().isDirty('posts/hello')).toBe(true)
    expect(store.getState().pendingKeys()).toContain('posts/hello')
    expect(store.getState().deletedKeys).toEqual(['posts/hello'])
  })

  it('discard un-stages a deletion (removes the doc + flag)', () => {
    const store = opened()
    store.getState().markDeleted('posts/hello')
    store.getState().discard('posts/hello')
    expect(store.getState().pendingKeys()).not.toContain('posts/hello')
    expect(store.getState().deletedKeys).toEqual([])
    expect(store.getState().documents['posts/hello']).toBeUndefined()
  })

  it('markCommitted removes a deleted doc from the store', () => {
    const store = opened()
    store.getState().markDeleted('posts/hello')
    store.getState().markCommitted(['posts/hello'])
    expect(store.getState().documents['posts/hello']).toBeUndefined()
    expect(store.getState().deletedKeys).toEqual([])
    expect(store.getState().pendingKeys()).not.toContain('posts/hello')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/react test -- editor`
Expected: FAIL — `markDeleted is not a function`.

- [ ] **Step 3: Implement** — interface additions (after `newKeys`/`createDoc`):

```ts
  deletedKeys: string[]
  markDeleted: (key: string) => void
```

Initial state (next to `newKeys: []`): `deletedKeys: [],`

`markDeleted` (after `createDoc`):

```ts
    markDeleted: (key) =>
      set((s) => ({
        deletedKeys: s.deletedKeys.includes(key) ? s.deletedKeys : [...s.deletedKeys, key],
      })),
```

Replace `isDirty` (add the deletedKeys check):

```ts
    isDirty: (key) => {
      const s = get()
      const doc = s.documents[key]
      if (!doc) return false
      if (s.newKeys.includes(key) || s.deletedKeys.includes(key)) return true
      return JSON.stringify(doc.data) !== JSON.stringify(doc.baseData)
    },
```

Replace `discard`:

```ts
    discard: (key) =>
      set((s) => {
        const doc = s.documents[key]
        if (!doc) return s
        if (s.newKeys.includes(key) || s.deletedKeys.includes(key)) {
          const { [key]: _removed, ...rest } = s.documents
          return {
            documents: rest,
            newKeys: s.newKeys.filter((k) => k !== key),
            deletedKeys: s.deletedKeys.filter((k) => k !== key),
          }
        }
        return { documents: { ...s.documents, [key]: { ...doc, data: doc.baseData } } }
      }),
```

Replace `markCommitted`:

```ts
    markCommitted: (keys) =>
      set((s) => {
        const documents = { ...s.documents }
        for (const key of keys) {
          if (s.deletedKeys.includes(key)) {
            delete documents[key]
          } else {
            const doc = documents[key]
            if (doc) documents[key] = { ...doc, baseData: doc.data }
          }
        }
        return {
          documents,
          newKeys: s.newKeys.filter((k) => !keys.includes(k)),
          deletedKeys: s.deletedKeys.filter((k) => !keys.includes(k)),
        }
      }),
```

(The `_removed` destructure may need `// eslint-disable-next-line @typescript-eslint/no-unused-vars` per the existing convention.)

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/react test -- editor`
Expected: PASS (existing editor tests + the 3 new + the prior create-doc tests).

- [ ] **Step 5: Full gate + changeset + commit**

Run: `pnpm --filter @quoin/react test && pnpm --filter @quoin/react typecheck && pnpm --filter @quoin/react lint`

```bash
# .changeset/quoin-react-deleted-keys.md → '"@quoin/react": minor'
# body: "editor store: track staged deletions (deletedKeys + markDeleted); deleted docs are pending, discard un-stages, markCommitted removes them"
git add packages/react/src/store/editor.ts packages/react/src/store/editor.test.ts .changeset
git commit -m "feat(react): track staged deletions in the editor store"
```

---

### Task 2: `docStateKey` + `deleteItem`

**Files:**

- Modify: `packages/admin/src/data/itemActions.ts`
- Modify: `packages/admin/src/data/itemActions.test.ts`

**Interfaces:**

- Consumes: `DocState`/`EditorStore` from `@quoin/react`.
- Produces:
  - `function docStateKey(doc: DocState): string` — `doc.slug ? \`${doc.collection}/${doc.slug}\` : doc.collection`.
  - `function deleteItem(store: EditorStore, collection: string, slug: string): string` — ensures a placeholder docState (`{collection, slug, data:{}, baseData:{}}`) is open (only if absent), then `markDeleted`; returns the docKey.

- [ ] **Step 1: Add tests** (append to `itemActions.test.ts`)

```ts
import type { DocState } from '@quoin/react'
import { deleteItem, docStateKey } from './itemActions'

describe('docStateKey', () => {
  it('keys items by collection/slug and singles by collection', () => {
    expect(
      docStateKey({ collection: 'posts', slug: 'a', data: {}, baseData: {} } as DocState),
    ).toBe('posts/a')
    expect(docStateKey({ collection: 'home', data: {}, baseData: {} } as DocState)).toBe('home')
  })
})

describe('deleteItem', () => {
  it('stages a deletion (pending + tracked)', () => {
    const store = createEditorStore()
    const key = deleteItem(store, 'posts', 'hello')
    expect(key).toBe('posts/hello')
    expect(store.getState().deletedKeys).toContain('posts/hello')
    expect(store.getState().pendingKeys()).toContain('posts/hello')
  })

  it('does not clobber an already-open doc', () => {
    const store = createEditorStore()
    store.getState().open('posts/hello', {
      collection: 'posts',
      slug: 'hello',
      data: { title: 'Edited' },
      baseData: { title: 'Hi' },
    })
    deleteItem(store, 'posts', 'hello')
    expect(store.getState().getValue('posts/hello', 'title')).toBe('Edited')
    expect(store.getState().deletedKeys).toContain('posts/hello')
  })
})
```

(Merge the imports with the file's existing `@quoin/react`/vitest imports rather than duplicating.)

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- itemActions`
Expected: FAIL — `deleteItem`/`docStateKey` not exported.

- [ ] **Step 3: Implement** — add to `itemActions.ts`:

```ts
import type { CollectionDef, DocumentData } from '@quoin/core'
import type { DocState, EditorStore } from '@quoin/react'
```

```ts
export function docStateKey(doc: DocState): string {
  return doc.slug ? `${doc.collection}/${doc.slug}` : doc.collection
}

export function deleteItem(store: EditorStore, collection: string, slug: string): string {
  const key = itemDocKey(collection, slug)
  if (!store.getState().documents[key]) {
    store.getState().open(key, { collection, slug, data: {}, baseData: {} })
  }
  store.getState().markDeleted(key)
  return key
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- itemActions`
Expected: PASS.

- [ ] **Step 5: Typecheck, lint, commit**

```bash
git add packages/admin/src/data/itemActions.ts packages/admin/src/data/itemActions.test.ts
git commit -m "feat(admin): add deleteItem + docStateKey"
```

---

### Task 3: Publish path — delete ops + skip-validate deleted

**Files:**

- Modify: `packages/admin/src/data/buildChangeset.ts`
- Modify: `packages/admin/src/data/buildChangeset.test.ts`
- Modify: `packages/admin/src/data/usePublish.ts`
- Modify: `packages/admin/src/data/usePublish.test.tsx`

**Interfaces:**

- `buildChangeset(config, docStates, deletedKeys?: readonly string[])` — a docState whose `docStateKey` is in `deletedKeys` produces `{ op: 'delete', path }`; others produce `{ op: 'write', path, content }`.
- `usePublish.publish` validates only non-deleted docs and passes `store.getState().deletedKeys` to `buildChangeset`.

- [ ] **Step 1: Add tests**

`buildChangeset.test.ts` — a deleted key emits a delete op:

```ts
import { docStateKey } from './itemActions'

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
```

(Use the file's existing `config` fixture; ensure it has a `posts` multiple collection with default path `content/posts`. `docStateKey` import verifies the key convention but isn't strictly needed in the test body — you may omit the import if unused.)

`usePublish.test.tsx` — a delete-only publish commits a delete and does not block on the deleted (empty) doc:

```ts
it('publishes a staged deletion as a delete op', async () => {
  const adapter = createMemoryAdapter({ 'content/posts/gone.json': '{"title":"Gone"}' })
  const store = createEditorStore()
  store.getState().open('posts/gone', { collection: 'posts', slug: 'gone', data: {}, baseData: {} })
  store.getState().markDeleted('posts/gone')

  const commits: Changeset[] = []
  const spy: Adapter = {
    list: adapter.list,
    read: adapter.read,
    commit: (cs) => {
      commits.push(cs)
      return adapter.commit(cs)
    },
  }
  const { result } = renderHook(() => usePublish(postsConfig), { wrapper: wrapper(spy, store) })
  await act(async () => {
    await result.current.publish()
  })
  await waitFor(() => expect(result.current.pendingCount).toBe(0))
  expect(commits[0]?.changes).toContainEqual({ op: 'delete', path: 'content/posts/gone.json' })
})
```

Add a `postsConfig` fixture (a `multiple` `posts` collection with a required `title`) so the deleted doc, if it were validated, would be invalid — proving deletions skip validation. Import `Changeset`/`Adapter` types from `@quoin/core`. Reuse the file's `wrapper` helper.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm --filter @quoin/admin test -- buildChangeset usePublish`
Expected: FAIL — buildChangeset ignores `deletedKeys` (writes instead of deletes); usePublish would block on the invalid deleted doc.

- [ ] **Step 3: Implement**

`buildChangeset.ts`:

```ts
import type { ChangeOp, Changeset, QuoinConfig } from '@quoin/core'
import { resolveContentPath, serializeDocument } from '@quoin/core'
import type { DocState } from '@quoin/react'
import { docStateKey } from './itemActions'

export function buildChangeset(
  config: QuoinConfig,
  docStates: DocState[],
  deletedKeys: readonly string[] = [],
): Changeset {
  const changes: ChangeOp[] = []
  for (const doc of docStates) {
    const def = config.collections[doc.collection]
    if (!def) continue
    const path = resolveContentPath(doc.collection, def, { slug: doc.slug, locale: doc.locale })
    if (deletedKeys.includes(docStateKey(doc))) {
      changes.push({ op: 'delete', path })
    } else {
      changes.push({
        op: 'write',
        path,
        content: serializeDocument(doc.data, def.format ?? 'json'),
      })
    }
  }
  return { message: `Update ${changes.length} document(s)`, changes }
}
```

`usePublish.ts` — update `publish` to exclude deleted from validation and pass `deletedKeys`:

```ts
import { docStateKey } from './itemActions'
```

```ts
const publish = async () => {
  const state = store.getState()
  const keys = state.pendingKeys()
  if (keys.length === 0) return
  const docStates = keys.map((k) => state.documents[k]).filter((d) => d !== undefined)
  const deletedKeys = state.deletedKeys
  const live = docStates.filter((d) => !deletedKeys.includes(docStateKey(d)))

  const problems = validatePending(config, live)
  if (problems.length > 0) {
    setInvalid(problems)
    setStatus('blocked')
    return
  }

  setInvalid([])
  setStatus('publishing')
  try {
    await adapter.commit(buildChangeset(config, docStates, deletedKeys))
    store.getState().markCommitted(keys)
    setStatus('idle')
  } catch {
    setStatus('error')
  }
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm --filter @quoin/admin test -- buildChangeset usePublish`
Expected: PASS (delete op emitted; delete-only publish commits + clears; deletion doesn't block).

- [ ] **Step 5: Full suite, typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`

```bash
git add packages/admin/src/data/buildChangeset.ts packages/admin/src/data/buildChangeset.test.ts packages/admin/src/data/usePublish.ts packages/admin/src/data/usePublish.test.tsx
git commit -m "feat(admin): publish staged deletions as delete ops"
```

---

### Task 4: `useCollectionEntries` — mark deleted, keep adapter data

**Files:**

- Modify: `packages/admin/src/data/useCollectionEntries.ts`
- Modify: `packages/admin/src/data/useCollectionEntries.test.tsx`

**Interfaces:**

- `CollectionEntry` gains `deleted: boolean`. A pending key that is in the store's `deletedKeys` marks the matching entry `deleted: true` **without** overwriting the adapter item's `data` (the row still displays its content, struck through). Non-deleted pending keys overlay data as before (`deleted: false`).

- [ ] **Step 1: Add the test**

```tsx
it('marks a staged deletion without losing the adapter data', async () => {
  const adapter = createMemoryAdapter({
    'content/posts/hello.json': JSON.stringify({ title: 'Hello' }),
  })
  const store = createEditorStore()
  store.getState().open('posts/hello', {
    collection: 'posts',
    slug: 'hello',
    data: {},
    baseData: {},
  })
  store.getState().markDeleted('posts/hello')

  const { result } = renderHook(() => useCollectionEntries('posts', posts), {
    wrapper: wrapper(adapter, store),
  })
  await waitFor(() => expect(result.current.status).toBe('ready'))
  const state = result.current
  if (state.status !== 'ready') throw new Error('expected ready')
  const hello = state.entries.find((e) => e.slug === 'hello')
  expect(hello).toMatchObject({ deleted: true, data: { title: 'Hello' } })
})
```

(Also update the existing merge test's expectations to include `deleted: false` where it asserts entry shape — e.g. `pending:false` items are now also `deleted:false`.)

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- useCollectionEntries`
Expected: FAIL — `deleted` is missing / the deleted entry's data is `{}`.

- [ ] **Step 3: Implement** — add `deleted` and the deletion-aware merge:

```ts
export interface CollectionEntry {
  slug: string
  data: DocumentData
  pending: boolean
  deleted: boolean
}
```

Replace the merge body:

```ts
const state = store.getState()
const deletedKeys = state.deletedKeys
const pendingSlugs = pendingKey ? pendingKey.split(',') : []
const bySlug = new Map<string, CollectionEntry>()
for (const item of load.items) {
  bySlug.set(item.slug, { ...item, pending: false, deleted: false })
}
for (const key of pendingSlugs) {
  const doc = state.documents[key]
  if (!doc) continue
  const slug = key.slice(prefix.length)
  if (deletedKeys.includes(key)) {
    const existing = bySlug.get(slug)
    bySlug.set(slug, {
      slug,
      data: existing ? existing.data : doc.data,
      pending: true,
      deleted: true,
    })
  } else {
    bySlug.set(slug, { slug, data: doc.data, pending: true, deleted: false })
  }
}
return { status: 'ready', entries: [...bySlug.values()] }
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- useCollectionEntries`
Expected: PASS.

- [ ] **Step 5: Full suite, typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`

```bash
git add packages/admin/src/data/useCollectionEntries.ts packages/admin/src/data/useCollectionEntries.test.tsx
git commit -m "feat(admin): mark deleted entries while keeping their data"
```

---

### Task 5: `ListView` — Delete / Undo per row

**Files:**

- Modify: `packages/admin/src/views/ListView.tsx`
- Modify: `packages/admin/src/views/ListView.test.tsx`

**Interfaces:**

- Consumes: `deleteItem`, `itemDocKey` (Task 2); `useEditorStore`.
- Produces: each row shows **Delete** (→ `deleteItem`, stages deletion) when not deleted, or **Undo** (→ `store.discard(itemDocKey(...))`) when `entry.deleted`; deleted rows carry `data-pending-delete` and render struck-through. Existing Duplicate + New + pending `•` preserved.

- [ ] **Step 1: Add tests** (`ListView.test.tsx`)

```tsx
it('stages a deletion and marks the row', async () => {
  const adapter = createMemoryAdapter({
    'content/posts/hello.json': JSON.stringify({ title: 'Hello' }),
  })
  const { container } = renderList(adapter)
  await screen.findByText('Hello')
  fireEvent.click(
    within(container.querySelector('[data-item="hello"]')!).getByRole('button', {
      name: /^delete$/i,
    }),
  )
  await waitFor(() =>
    expect(container.querySelector('[data-item="hello"][data-pending-delete]')).toBeInTheDocument(),
  )
})

it('undoes a staged deletion', async () => {
  const adapter = createMemoryAdapter({
    'content/posts/hello.json': JSON.stringify({ title: 'Hello' }),
  })
  const { container } = renderList(adapter)
  await screen.findByText('Hello')
  const row = () => container.querySelector('[data-item="hello"]')!
  fireEvent.click(within(row()).getByRole('button', { name: /^delete$/i }))
  await waitFor(() =>
    expect(within(row()).getByRole('button', { name: /undo/i })).toBeInTheDocument(),
  )
  fireEvent.click(within(row()).getByRole('button', { name: /undo/i }))
  await waitFor(() =>
    expect(
      container.querySelector('[data-item="hello"][data-pending-delete]'),
    ).not.toBeInTheDocument(),
  )
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm --filter @quoin/admin test -- ListView`
Expected: FAIL — no Delete/Undo button / no `data-pending-delete`.

- [ ] **Step 3: Implement** — in `ListView.tsx`, import `deleteItem`, `itemDocKey`; on each row add the marker + the action cell button:

Add to imports:

```ts
import { createItem, deleteItem, duplicateItem, itemDocKey } from '../data/itemActions'
```

On the `<tr>` add `data-pending-delete={entry.deleted ? '' : undefined}` and include strike styling in `className` (e.g. `cn('bg-card cursor-pointer', entry.deleted && 'line-through opacity-60')` — import `cn` from `../lib/cn`). Keep the pending `•` as `entry.pending && !entry.deleted ? ' •' : ''`.

In the actions `<td>`, after the Duplicate button add:

```tsx
{
  entry.deleted ? (
    <button
      type="button"
      aria-label="Undo delete"
      className="border-border bg-card ml-1 border px-2 py-0.5 font-mono text-xs"
      onClick={(e) => {
        e.stopPropagation()
        store.getState().discard(itemDocKey(collection, entry.slug))
      }}
    >
      Undo
    </button>
  ) : (
    <button
      type="button"
      aria-label="Delete"
      className="border-border bg-card ml-1 border px-2 py-0.5 font-mono text-xs"
      onClick={(e) => {
        e.stopPropagation()
        deleteItem(store, collection, entry.slug)
      }}
    >
      Delete
    </button>
  )
}
```

(Deleted rows keep their row-click `open` — harmless; or you may guard it. Not required for this slice.)

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm --filter @quoin/admin test -- ListView`
Expected: PASS (delete marks row + shows Undo; undo clears it; existing new/duplicate/pending tests green).

- [ ] **Step 5: Full suite, typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`

```bash
git add packages/admin/src/views/ListView.tsx packages/admin/src/views/ListView.test.tsx
git commit -m "feat(admin): delete + undo list items"
```

---

### Task 6: Barrel + full verification + changeset

**Files:**

- Modify: `packages/admin/src/index.ts`

- [ ] **Step 1: Append the new exports** (keep existing)

```ts
export { deleteItem, docStateKey } from './data/itemActions'
```

(`CollectionEntry` — now with `deleted` — is already exported; no change to its export line.)

- [ ] **Step 2: Full gate**

Run: `pnpm --filter @quoin/react test && pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin build && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: all pass; `dist/index.js` + `dist/index.d.ts` + `dist/admin.css`. (If admin tests fail to resolve `@quoin/react`'s `markDeleted`, run `pnpm --filter @quoin/react build` first.)

- [ ] **Step 3: Workspace check**

Run: `pnpm check`; then `pnpm install --frozen-lockfile` (exit 0). (If `pnpm check` fails ONLY on prettier `format:check` of a `docs/superpowers/plans/` markdown, note it — treat the code gate as passing.)

- [ ] **Step 4: Changeset + commit**

```bash
# .changeset/quoin-admin-delete-item.md → '"@quoin/admin": minor'
# body: "admin: delete (and undo) items in a multiple collection from the list view — staged into the working set and committed as a delete op on Publish"
git add packages/admin/src/index.ts .changeset
git commit -m "feat(admin): expose deleteItem"
```

---

### Task 7: Demo browser verification (no code change)

- [ ] Build + serve: `pnpm --filter @quoin/admin build && pnpm --filter @quoin/demo dev`.
- [ ] Verify (record in report): open **Blog** → **Delete** a row → it renders struck-through with **Undo**, PublishBar counts the pending change → **Undo** restores it → Delete again + **Publish** → the item is gone from the list (and from localStorage). No commit; verification only.

---

## Self-Review

**1. Spec coverage (§6.4 / §6.2):**

- **Delete** stages a deletion into the working set (Tasks 1, 2, 5); pending until Publish; **Publish** commits it as `{ op: 'delete' }` (Task 3). ✓
- Per-row pending marker + **Undo** (discard) (Task 5); Discard-all already clears deletions (store `discard`). ✓
- A deleted doc is not validated and does not block Publish (Task 3 — `live` excludes deleted). ✓

**2. Placeholder scan:** No TBD/TODO. The deleted-row still shows its data (adapter-sourced) struck-through — a real, tested state.

**3. Type/name consistency:** `deletedKeys`/`markDeleted` (Task 1) consumed by `deleteItem` (Task 2), `usePublish`/`buildChangeset` (Task 3), `useCollectionEntries` (Task 4), `ListView` (Task 5). `docStateKey` shared by `buildChangeset` + `usePublish`. `CollectionEntry.deleted` flows into `ListView`.

**Deferred (explicit):**

- Restoring in-progress edits on undo-after-edit-then-delete (undo currently reverts to the committed file); bulk/multi-select delete; the GitHub `writeBinary`; and — still — `@quoin/server` + auth and the GitHub demo wiring.
