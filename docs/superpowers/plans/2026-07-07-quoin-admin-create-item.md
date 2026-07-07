# Quoin Admin — Create & Duplicate List Items Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let editors create a new item (and duplicate an existing one) in a `multiple` collection from the list view — staged into the working set and shown in the list as pending until Publish.

**Architecture:** A created/duplicated item is a new document opened into the Zustand editor store with an empty `baseData` (so Publish writes a new file). Because a brand-new item can be empty (no field defaults), content-dirtiness alone won't mark it pending, so `@quoin/react`'s store gains lightweight **new-item tracking** (`newKeys` + `createDoc`): a tracked doc is pending even when empty, and `discard`/`markCommitted` clear the flag. In `@quoin/admin`: a slug helper, a `useCollectionEntries` hook that merges adapter items with the collection's pending-new store docs (marking each `pending`), item-action helpers (`createItem`/`duplicateItem`), and a `ListView` "New"/per-row "Duplicate" that stage the item and navigate to its editor. Publish already writes new docs (they're `write` ops) — no Publish/changeset changes. **Delete** (staging a deletion) needs deletion-tracking + delete changeset ops and is a separate follow-up.

**Tech Stack:** React 19, `@quoin/react` (editor store), `@quoin/core` (`CollectionDef`, `DocumentData`), the admin adapter/data hooks + router, Vitest 3 + jsdom + Testing Library 16, tsup, Tailwind v4, Vite (demo).

## Global Constraints

- **ESM-only**; `verbatimModuleSyntax` on — split `import type`/`export type` from value imports/exports exactly.
- **`noUncheckedIndexedAccess`** on — guard `documents[key]`, array indexing, `def.fields[c]`.
- **React 19**: hooks unconditional & top-level. In jsdom tests use Testing Library `fireEvent`; the list is admin chrome (queried via `screen`); async adapter reads use `findBy*`/`waitFor`.
- **Working-set semantics:** a created/duplicated item is a pending doc (via `createDoc`), Published as a `write` (`buildChangeset` already emits writes for pending docs). No file exists until Publish. `discard` of a new item removes it entirely; `markCommitted` clears its new-flag.
- **TDD**: failing test first, watch it fail, implement minimally, watch it pass, commit. Each task ends green (test + typecheck + lint).
- **Conventional Commits**; **Changesets** — this slice versions `@quoin/react` (minor, `createDoc`) and `@quoin/admin` (minor). The demo app is private → no changeset.

---

## File Structure

New:

- `packages/admin/src/data/slug.ts` — `uniqueSlug(base, taken)` (+ `slugify`).
- `packages/admin/src/data/slug.test.ts`
- `packages/admin/src/data/useCollectionEntries.ts` — adapter items merged with pending-new store docs → `{slug, data, pending}[]`.
- `packages/admin/src/data/useCollectionEntries.test.tsx`
- `packages/admin/src/data/itemActions.ts` — `createItem`/`duplicateItem` (open a new tracked doc).
- `packages/admin/src/data/itemActions.test.ts`

Modified:

- `packages/react/src/store/editor.ts` — add `newKeys` + `createDoc`; `isDirty`/`discard`/`markCommitted` honor it (Task 1).
- `packages/admin/src/views/ListView.tsx` — use `useCollectionEntries`; add New + per-row Duplicate; pending marker (Task 5).
- `packages/admin/src/views/ListView.test.tsx` — create/duplicate/pending coverage (Task 5).
- `packages/admin/src/index.ts` — export the new admin API (Task 6).

---

### Task 1: New-item tracking in the editor store

**Files:**

- Modify: `packages/react/src/store/editor.ts`
- Test: `packages/react/src/store/editor.test.ts` (append)

**Interfaces:**

- Produces on `EditorState`:
  - `newKeys: string[]` — keys of docs staged as new (not yet persisted).
  - `createDoc: (key: string, doc: DocState) => void` — opens `doc` and marks `key` new.
  - `isDirty(key)` returns `true` when `key` is in `newKeys` (even if `data` equals `baseData`).
  - `discard(key)` removes a new doc entirely (and its `newKeys` entry); for a non-new doc it still reverts `data` to `baseData`.
  - `markCommitted(keys)` clears those keys from `newKeys` (in addition to snapshotting `baseData`).

- [ ] **Step 1: Write the failing test** (append to `packages/react/src/store/editor.test.ts`)

```ts
describe('createDoc / new-item tracking', () => {
  it('marks a newly created (empty) doc as dirty and pending', () => {
    const store = createEditorStore()
    store.getState().createDoc('posts/untitled', {
      collection: 'posts',
      slug: 'untitled',
      data: {},
      baseData: {},
    })
    expect(store.getState().isDirty('posts/untitled')).toBe(true)
    expect(store.getState().pendingKeys()).toContain('posts/untitled')
  })

  it('discard removes a new doc entirely', () => {
    const store = createEditorStore()
    store
      .getState()
      .createDoc('posts/x', { collection: 'posts', slug: 'x', data: {}, baseData: {} })
    store.getState().discard('posts/x')
    expect(store.getState().pendingKeys()).not.toContain('posts/x')
    expect(store.getState().getValue('posts/x', 'title')).toBeUndefined()
  })

  it('markCommitted clears the new flag (doc stays, no longer dirty)', () => {
    const store = createEditorStore()
    store.getState().createDoc('posts/x', {
      collection: 'posts',
      slug: 'x',
      data: { title: 'Hi' },
      baseData: {},
    })
    store.getState().markCommitted(['posts/x'])
    expect(store.getState().isDirty('posts/x')).toBe(false)
    expect(store.getState().getValue('posts/x', 'title')).toBe('Hi')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/react test -- editor`
Expected: FAIL — `createDoc is not a function`.

- [ ] **Step 3: Implement** — add `newKeys` to the `EditorState` interface (after `documents`) and `createDoc` (after `open`), and update `isDirty`/`discard`/`markCommitted`.

In the `EditorState` interface:

```ts
  newKeys: string[]
  createDoc: (key: string, doc: DocState) => void
```

In `createEditorStore()`'s returned object — add the initial state field (next to `documents: {}`):

```ts
    newKeys: [],
```

Add `createDoc` (after `open`):

```ts
    createDoc: (key, doc) =>
      set((s) => ({
        documents: { ...s.documents, [key]: doc },
        newKeys: s.newKeys.includes(key) ? s.newKeys : [...s.newKeys, key],
      })),
```

Replace `isDirty`:

```ts
    isDirty: (key) => {
      const s = get()
      const doc = s.documents[key]
      if (!doc) return false
      if (s.newKeys.includes(key)) return true
      return JSON.stringify(doc.data) !== JSON.stringify(doc.baseData)
    },
```

Replace `discard`:

```ts
    discard: (key) =>
      set((s) => {
        const doc = s.documents[key]
        if (!doc) return s
        if (s.newKeys.includes(key)) {
          const { [key]: _removed, ...rest } = s.documents
          return { documents: rest, newKeys: s.newKeys.filter((k) => k !== key) }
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
          const doc = documents[key]
          if (doc) documents[key] = { ...doc, baseData: doc.data }
        }
        return { documents, newKeys: s.newKeys.filter((k) => !keys.includes(k)) }
      }),
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/react test -- editor`
Expected: PASS (existing editor tests + the 3 new ones).

- [ ] **Step 5: Full gate + changeset + commit**

Run: `pnpm --filter @quoin/react test && pnpm --filter @quoin/react typecheck && pnpm --filter @quoin/react lint`
Expected: all pass.

```bash
# .changeset/quoin-react-create-doc.md → '"@quoin/react": minor'
# body: "editor store: add createDoc + newKeys so staged-new documents are pending even when empty; discard removes a new doc, markCommitted clears its new flag"
git add packages/react/src/store/editor.ts packages/react/src/store/editor.test.ts .changeset
git commit -m "feat(react): track newly created documents in the editor store"
```

---

### Task 2: Slug helpers

**Files:**

- Create: `packages/admin/src/data/slug.ts`
- Test: `packages/admin/src/data/slug.test.ts`

**Interfaces:**

- Produces:
  - `function slugify(value: string): string` — lowercase, spaces/punctuation → single hyphens, trimmed of leading/trailing hyphens; empty input → `''`.
  - `function uniqueSlug(base: string, taken: readonly string[]): string` — `base` (slugified; falls back to `'untitled'` when empty) if free, else `${base}-2`, `${base}-3`, … until unused.

- [ ] **Step 1: Write the failing test**

```ts
// packages/admin/src/data/slug.test.ts
import { describe, expect, it } from 'vitest'
import { slugify, uniqueSlug } from './slug'

describe('slugify', () => {
  it('lowercases and hyphenates', () => {
    expect(slugify('Hello World')).toBe('hello-world')
  })
  it('collapses punctuation and trims hyphens', () => {
    expect(slugify('  Foo -- Bar!  ')).toBe('foo-bar')
  })
  it('returns empty for empty-ish input', () => {
    expect(slugify('   ')).toBe('')
  })
})

describe('uniqueSlug', () => {
  it('returns the base when free', () => {
    expect(uniqueSlug('post', [])).toBe('post')
  })
  it('suffixes when taken', () => {
    expect(uniqueSlug('post', ['post', 'post-2'])).toBe('post-3')
  })
  it('falls back to untitled for empty base', () => {
    expect(uniqueSlug('', [])).toBe('untitled')
    expect(uniqueSlug('', ['untitled'])).toBe('untitled-2')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- slug`
Expected: FAIL — `Failed to resolve import './slug'`.

- [ ] **Step 3: Implement**

```ts
// packages/admin/src/data/slug.ts
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function uniqueSlug(base: string, taken: readonly string[]): string {
  const root = slugify(base) || 'untitled'
  if (!taken.includes(root)) return root
  let n = 2
  while (taken.includes(`${root}-${n}`)) n += 1
  return `${root}-${n}`
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- slug`
Expected: PASS.

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/data/slug.ts packages/admin/src/data/slug.test.ts
git commit -m "feat(admin): add slug helpers"
```

---

### Task 3: `itemActions` — create/duplicate a staged item

**Files:**

- Create: `packages/admin/src/data/itemActions.ts`
- Test: `packages/admin/src/data/itemActions.test.ts`

**Interfaces:**

- Consumes: `CollectionDef`, `DocumentData` from `@quoin/core`; `EditorStore` from `@quoin/react`.
- Produces:
  - `function itemDocKey(collection: string, slug: string): string` — `\`${collection}/${slug}\``.
  - `function createItem(store: EditorStore, collection: string, def: CollectionDef, slug: string): string` — seeds field defaults, `createDoc`s a new tracked doc (`baseData: {}`), returns the docKey.
  - `function duplicateItem(store: EditorStore, collection: string, def: CollectionDef, slug: string, source: DocumentData): string` — `createDoc`s a new tracked doc whose data is a deep-ish copy of `source`, returns the docKey.

- [ ] **Step 1: Write the failing test**

```ts
// packages/admin/src/data/itemActions.test.ts
import type { CollectionDef } from '@quoin/core'
import { createEditorStore } from '@quoin/react'
import { describe, expect, it } from 'vitest'
import { createItem, duplicateItem, itemDocKey } from './itemActions'

const posts: CollectionDef = {
  type: 'multiple',
  label: 'Blog',
  slug: { from: 'title' },
  fields: {
    title: { type: 'text', label: 'Title', required: true },
    draft: { type: 'boolean', label: 'Draft', default: true },
  },
}

describe('itemActions', () => {
  it('createItem stages a new tracked doc seeded with defaults', () => {
    const store = createEditorStore()
    const key = createItem(store, 'posts', posts, 'untitled')
    expect(key).toBe('posts/untitled')
    expect(store.getState().isDirty(key)).toBe(true)
    expect(store.getState().getValue(key, 'draft')).toBe(true) // seeded default
    expect(store.getState().pendingKeys()).toContain('posts/untitled')
  })

  it('duplicateItem stages a copy of the source data', () => {
    const store = createEditorStore()
    const key = duplicateItem(store, 'posts', posts, 'hello-2', { title: 'Hello', draft: false })
    expect(key).toBe('posts/hello-2')
    expect(store.getState().getValue(key, 'title')).toBe('Hello')
    expect(store.getState().getValue(key, 'draft')).toBe(false)
    expect(store.getState().isDirty(key)).toBe(true)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- itemActions`
Expected: FAIL — `Failed to resolve import './itemActions'`.

- [ ] **Step 3: Implement**

```ts
// packages/admin/src/data/itemActions.ts
import type { CollectionDef, DocumentData } from '@quoin/core'
import type { EditorStore } from '@quoin/react'

export function itemDocKey(collection: string, slug: string): string {
  return `${collection}/${slug}`
}

function seedDefaults(def: CollectionDef): DocumentData {
  const data: DocumentData = {}
  for (const [name, field] of Object.entries(def.fields)) {
    if (field.default !== undefined) data[name] = field.default
  }
  return data
}

export function createItem(
  store: EditorStore,
  collection: string,
  def: CollectionDef,
  slug: string,
): string {
  const key = itemDocKey(collection, slug)
  const data = seedDefaults(def)
  store.getState().createDoc(key, { collection, slug, data, baseData: {} })
  return key
}

export function duplicateItem(
  store: EditorStore,
  collection: string,
  def: CollectionDef,
  slug: string,
  source: DocumentData,
): string {
  const key = itemDocKey(collection, slug)
  const data = structuredClone(source)
  store.getState().createDoc(key, { collection, slug, data, baseData: {} })
  return key
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- itemActions`
Expected: PASS.

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/data/itemActions.ts packages/admin/src/data/itemActions.test.ts
git commit -m "feat(admin): add create/duplicate item actions"
```

---

### Task 4: `useCollectionEntries` — merge adapter items + pending-new docs

**Files:**

- Create: `packages/admin/src/data/useCollectionEntries.ts`
- Test: `packages/admin/src/data/useCollectionEntries.test.tsx`

**Interfaces:**

- Consumes: `useCollectionItems` (`./useCollectionItems`); `useEditorStore` (`../store/AdminStoreContext`); `useStore` from `zustand`; `CollectionDef`, `DocumentData` from `@quoin/core`.
- Produces:
  - `interface CollectionEntry { slug: string; data: DocumentData; pending: boolean }`
  - `type EntriesLoad = { status: 'loading' } | { status: 'ready'; entries: CollectionEntry[] } | { status: 'error'; error: string }`
  - `function useCollectionEntries(name: string, def: CollectionDef): EntriesLoad` — when the underlying `useCollectionItems` is `ready`, merges its items (`pending: false`) with the store's pending docs for this collection (keyed `\`${name}/${slug}\``), where a pending doc overrides/adds by slug and is marked `pending: true`. Loading/error pass through.

- [ ] **Step 1: Write the failing test**

```tsx
// packages/admin/src/data/useCollectionEntries.test.tsx
import { createMemoryAdapter } from '@quoin/core'
import type { Adapter, CollectionDef } from '@quoin/core'
import { createEditorStore } from '@quoin/react'
import type { EditorStore } from '@quoin/react'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { AdminStoreProvider } from '../store/AdminStoreContext'
import { AdapterProvider } from './AdapterContext'
import { useCollectionEntries } from './useCollectionEntries'

const posts: CollectionDef = {
  type: 'multiple',
  label: 'Blog',
  slug: { from: 'title' },
  fields: {},
}

function wrapper(adapter: Adapter, store: EditorStore) {
  return ({ children }: { children: ReactNode }) => (
    <AdapterProvider adapter={adapter}>
      <AdminStoreProvider store={store}>{children}</AdminStoreProvider>
    </AdapterProvider>
  )
}

describe('useCollectionEntries', () => {
  it('merges adapter items with pending-new store docs', async () => {
    const adapter = createMemoryAdapter({
      'content/posts/hello.json': JSON.stringify({ title: 'Hello' }),
    })
    const store = createEditorStore()
    store.getState().createDoc('posts/draft-1', {
      collection: 'posts',
      slug: 'draft-1',
      data: { title: 'Draft One' },
      baseData: {},
    })

    const { result } = renderHook(() => useCollectionEntries('posts', posts), {
      wrapper: wrapper(adapter, store),
    })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    const state = result.current
    if (state.status !== 'ready') throw new Error('expected ready')

    const bySlug = Object.fromEntries(state.entries.map((e) => [e.slug, e]))
    expect(bySlug.hello).toMatchObject({ pending: false })
    expect(bySlug['draft-1']).toMatchObject({ pending: true, data: { title: 'Draft One' } })
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- useCollectionEntries`
Expected: FAIL — `Failed to resolve import './useCollectionEntries'`.

- [ ] **Step 3: Implement**

```ts
// packages/admin/src/data/useCollectionEntries.ts
import type { CollectionDef, DocumentData } from '@quoin/core'
import { useStore } from 'zustand'
import { useEditorStore } from '../store/AdminStoreContext'
import { useCollectionItems } from './useCollectionItems'

export interface CollectionEntry {
  slug: string
  data: DocumentData
  pending: boolean
}

export type EntriesLoad =
  | { status: 'loading' }
  | { status: 'ready'; entries: CollectionEntry[] }
  | { status: 'error'; error: string }

export function useCollectionEntries(name: string, def: CollectionDef): EntriesLoad {
  const store = useEditorStore()
  const load = useCollectionItems(name, def)
  // A primitive-ish key of this collection's pending doc slugs, so the selector is stable.
  const prefix = `${name}/`
  const pendingKey = useStore(store, (s) =>
    s
      .pendingKeys()
      .filter((k) => k.startsWith(prefix))
      .sort()
      .join(','),
  )

  if (load.status !== 'ready') return load

  const state = store.getState()
  const pendingSlugs = pendingKey ? pendingKey.split(',') : []
  const bySlug = new Map<string, CollectionEntry>()
  for (const item of load.items) bySlug.set(item.slug, { ...item, pending: false })
  for (const key of pendingSlugs) {
    const doc = state.documents[key]
    if (!doc) continue
    const slug = key.slice(prefix.length)
    bySlug.set(slug, { slug, data: doc.data, pending: true })
  }
  return { status: 'ready', entries: [...bySlug.values()] }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- useCollectionEntries`
Expected: PASS.

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/data/useCollectionEntries.ts packages/admin/src/data/useCollectionEntries.test.tsx
git commit -m "feat(admin): merge pending-new items into collection entries"
```

---

### Task 5: `ListView` — New + Duplicate + pending rows

**Files:**

- Modify: `packages/admin/src/views/ListView.tsx`
- Modify: `packages/admin/src/views/ListView.test.tsx`

**Interfaces:**

- Consumes: `useCollectionEntries` (Task 4), `createItem`/`duplicateItem`/`uniqueSlug` (Tasks 2–3), `useEditorStore`.
- Produces: `ListView` renders a **New {label}** button (creates a staged item → `onOpenItem`), rows from `useCollectionEntries` with a `data-pending` marker on staged rows and a per-row **Duplicate** button (stages a copy → `onOpenItem`); the existing row-click → `onOpenItem` and column rendering are preserved.

- [ ] **Step 1: Update `ListView.test.tsx`** — the list now sources from `useCollectionEntries`; add create/duplicate/pending coverage. The list is admin chrome (query via `screen`). Reuse the existing adapter-provider render helper but also wrap in `AdminStoreProvider` (New/Duplicate need the store). Add:

```tsx
it('creates a new item and opens it', async () => {
  const adapter = createMemoryAdapter()
  const onOpenItem = vi.fn()
  renderList(adapter, onOpenItem) // helper renders ListView in AdapterProvider + AdminStoreProvider
  fireEvent.click(await screen.findByRole('button', { name: /new blog/i }))
  expect(onOpenItem).toHaveBeenCalledWith('posts', 'untitled')
})

it('shows a staged item as pending in the list', async () => {
  const adapter = createMemoryAdapter()
  const { container } = renderList(adapter)
  fireEvent.click(await screen.findByRole('button', { name: /new blog/i }))
  await waitFor(() =>
    expect(container.querySelector('[data-item="untitled"][data-pending]')).toBeInTheDocument(),
  )
})

it('duplicates a row', async () => {
  const adapter = createMemoryAdapter({
    'content/posts/hello.json': JSON.stringify({ title: 'Hello' }),
  })
  const onOpenItem = vi.fn()
  const { container } = renderList(adapter, onOpenItem)
  await screen.findByText('Hello')
  fireEvent.click(
    within(container.querySelector('[data-item="hello"]')!).getByRole('button', {
      name: /duplicate/i,
    }),
  )
  expect(onOpenItem).toHaveBeenCalledWith('posts', 'hello-2')
})
```

Update the file's `renderList` helper to wrap in `AdminStoreProvider` (in addition to `AdapterProvider`) and to accept `onOpenItem`. Keep the existing "renders a row per item", "calls onOpenItem when a row is clicked", and "empty state" tests (empty state still shows when there are no entries — but note the New button is always present, so assert the empty `data-empty` cell as before). Use the `posts` fixture with `label: 'Blog'`, `list: { columns: ['title'] }`, `fields: { title: { type: 'text', label: 'Title' } }`.

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- ListView`
Expected: FAIL — no "New Blog" button / no `data-pending` / no Duplicate button yet.

- [ ] **Step 3: Implement** — rewrite `ListView.tsx` to use `useCollectionEntries` and add the actions:

```tsx
import type { CollectionDef } from '@quoin/core'
import type { KeyboardEvent, ReactNode } from 'react'
import { createItem, duplicateItem } from '../data/itemActions'
import { uniqueSlug } from '../data/slug'
import { useCollectionEntries } from '../data/useCollectionEntries'
import { useEditorStore } from '../store/AdminStoreContext'

function columnsFor(def: CollectionDef): string[] {
  if (def.type === 'multiple' && def.list?.columns) return def.list.columns
  return Object.keys(def.fields)
}

function formatCell(value: unknown): string {
  if (value === undefined || value === null) return ''
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  return JSON.stringify(value)
}

export interface ListViewProps {
  collection: string
  def: CollectionDef
  onOpenItem?: (collection: string, slug: string) => void
}

export function ListView({ collection, def, onOpenItem }: ListViewProps): ReactNode {
  const store = useEditorStore()
  const load = useCollectionEntries(collection, def)
  const columns = columnsFor(def)
  const entries = load.status === 'ready' ? load.entries : []
  const takenSlugs = entries.map((e) => e.slug)

  const onNew = () => {
    const slug = uniqueSlug('untitled', takenSlugs)
    createItem(store, collection, def, slug)
    onOpenItem?.(collection, slug)
  }

  return (
    <section data-view="list" data-collection={collection}>
      <h1>{def.label}</h1>
      <button
        type="button"
        className="border-border bg-card mb-3 border px-3 py-1 font-mono text-sm"
        onClick={onNew}
      >
        New {def.label}
      </button>
      {load.status === 'loading' ? <p data-loading>Loading…</p> : null}
      {load.status === 'error' ? (
        <p role="alert" className="text-destructive">
          {load.error}
        </p>
      ) : null}
      {load.status === 'ready' ? (
        <table className="w-full border-collapse">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c} className="border-border border-b px-3 py-1 text-left">
                  {def.fields[c]?.label ?? c}
                </th>
              ))}
              <th className="border-border border-b px-3 py-1" />
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 ? (
              <tr>
                <td
                  data-empty
                  colSpan={columns.length + 1}
                  className="bg-muted px-3 py-1 text-center"
                >
                  No items yet.
                </td>
              </tr>
            ) : (
              entries.map((entry) => {
                const open = () => onOpenItem?.(collection, entry.slug)
                return (
                  <tr
                    key={entry.slug}
                    data-item={entry.slug}
                    data-pending={entry.pending ? '' : undefined}
                    role="button"
                    tabIndex={0}
                    className="bg-card cursor-pointer"
                    onClick={open}
                    onKeyDown={(e: KeyboardEvent<HTMLTableRowElement>) => {
                      if (e.key === 'Enter') open()
                    }}
                  >
                    {columns.map((c) => (
                      <td key={c} className="border-border border-b px-3 py-1">
                        {formatCell(entry.data[c])}
                        {c === columns[0] && entry.pending ? ' •' : ''}
                      </td>
                    ))}
                    <td className="border-border border-b px-3 py-1">
                      <button
                        type="button"
                        aria-label="Duplicate"
                        className="border-border bg-card border px-2 py-0.5 font-mono text-xs"
                        onClick={(e) => {
                          e.stopPropagation()
                          const slug = uniqueSlug(`${entry.slug}-copy`, takenSlugs)
                          duplicateItem(store, collection, def, slug, entry.data)
                          onOpenItem?.(collection, slug)
                        }}
                      >
                        Duplicate
                      </button>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      ) : null}
    </section>
  )
}
```

Note: the Duplicate test expects slug `hello-2`; `uniqueSlug('hello-copy', ['hello'])` returns `hello-copy`, not `hello-2`. Align the test and implementation: the implementation duplicates as `uniqueSlug(\`${entry.slug}-copy\`, takenSlugs)`→ for`hello`with taken`['hello']`that is`hello-copy`. **Update the Task-5 duplicate test to expect `'hello-copy'`** (not `hello-2`).

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm --filter @quoin/admin test -- ListView`
Expected: PASS (new/pending/duplicate + preserved row-click/columns/empty).

- [ ] **Step 5: Full suite, typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: all pass.

```bash
git add packages/admin/src/views/ListView.tsx packages/admin/src/views/ListView.test.tsx
git commit -m "feat(admin): create + duplicate items from the list view"
```

---

### Task 6: Barrel + full verification + changeset

**Files:**

- Modify: `packages/admin/src/index.ts`

**Interfaces:**

- Produces: public exports for the slug helpers, item actions, and entries hook.

- [ ] **Step 1: Append to `packages/admin/src/index.ts`** (keep existing exports)

```ts
export { slugify, uniqueSlug } from './data/slug'
export { createItem, duplicateItem, itemDocKey } from './data/itemActions'
export { useCollectionEntries } from './data/useCollectionEntries'
export type { CollectionEntry, EntriesLoad } from './data/useCollectionEntries'
```

- [ ] **Step 2: Run the full package gate**

Run: `pnpm --filter @quoin/react test && pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin build && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: all pass; `dist/index.js` + `dist/index.d.ts` + `dist/admin.css` produced. (If admin tests fail to resolve `@quoin/react`'s `createDoc`, run `pnpm --filter @quoin/react build` first.)

- [ ] **Step 3: Run the workspace check**

Run: `pnpm check`
Expected: PASS. Then `pnpm install --frozen-lockfile` exit 0 (no dep changes). If Knip flags a new export as unused, confirm it's re-exported from `index.ts`. (If `pnpm check` fails ONLY on prettier `format:check` of a `docs/superpowers/plans/` markdown, that's the plan doc — note it, treat the code gate as passing.)

- [ ] **Step 4: Add the admin changeset and commit**

```bash
# .changeset/quoin-admin-create-item.md → '"@quoin/admin": minor'
# body: "admin: create and duplicate items in a multiple collection from the list view — staged into the working set (shown as pending) and opened for editing; Publish writes them as new files"
git add packages/admin/src/index.ts .changeset
git commit -m "feat(admin): expose create/duplicate item API"
```

---

### Task 7: Demo browser verification (no code change)

**Files:** none (the demo's `Blog` collection already exercises this).

- [ ] **Step 1: Build + serve**

Run: `pnpm --filter @quoin/admin build && pnpm --filter @quoin/demo dev`

- [ ] **Step 2: Manually verify** (record findings in the report):
  - Open **Blog** → click **New Blog** → a pending row appears (marked `•`) and the item editor opens.
  - Fill the title, go back to **Blog** → the pending item shows in the list.
  - **Duplicate** an existing row → a `-copy` item opens.
  - The **PublishBar** shows the pending count reflecting created items; Publish writes them (they persist in localStorage; reopening shows them as non-pending).

(This task is verification only — no commit. If a defect surfaces, file it as a follow-up or fix under the relevant package with its own test.)

---

## Self-Review

**1. Spec coverage (§6.4 / §6.2):**

- **Create** (stages a new item into the working set) → `createItem` + store `createDoc` (Tasks 1, 3, 5). ✓
- **Duplicate** (stages a new item copying a row) → `duplicateItem` (Tasks 3, 5). ✓
- List mutations are **pending until Publish** → new items are pending docs shown with a `data-pending` marker via `useCollectionEntries` (Tasks 4, 5); Publish writes them (existing `buildChangeset` write path). ✓
- Per-document/list pending markers (§6.2) → the `•` + `data-pending` row marker (Task 5). ✓

**2. Placeholder scan:** No TBD/TODO. Provisional slug (`untitled`, `-copy`) is an explicit, documented choice; title-based slug regeneration is deferred.

**3. Type/name consistency:** `createDoc(key, doc: DocState)` (Task 1) called by `createItem`/`duplicateItem` (Task 3). `itemDocKey`/`createItem`/`duplicateItem` + `uniqueSlug` consumed by `ListView` (Task 5). `useCollectionEntries` returns `CollectionEntry[]` consumed by `ListView`. `EditorStore` type from `@quoin/react` used by `itemActions`. `pendingKeys()` (now including new keys) drives both Publish and the `useCollectionEntries` pending merge.

**Deferred (explicit, each a later slice):**

- **Delete** (stage a deletion) — needs store deletion-tracking + `{op:'delete'}` changeset ops; its own slice.
- **Title-based slug** (`slug.from`) generation/rename on save — items keep their provisional slug for now.
- Pagination, search, sort (`@tanstack/react-table`), status badges, and clamping a stale block `selectedIndex` (prior follow-up).
- The GitHub adapter + server + auth.
