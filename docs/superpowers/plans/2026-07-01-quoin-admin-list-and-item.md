# Quoin Admin — Data Layer + List & Item Editing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the admin an adapter-backed read layer so `multiple` collections list their items and any document (single or item) opens with its real stored content in the editable form built in the previous slice.

**Architecture:** A small `@quoin/admin` data layer over the `@quoin/core` `Adapter` (`list`/`read`): (1) an `AdapterProvider`/`useAdapter` context; (2) pure path helpers to map a collection to its list directory and back to slugs; (3) a `useDocument` hook that reads + parses one document; (4) a `useCollectionItems` hook that lists + reads + parses a collection's items; (5) a `DocumentEditor` that shows load/error state then renders the existing `DocumentForm` seeded with loaded data; (6) a real `ListView` table whose rows open an item. `AdminApp` gains an `adapter` prop, wraps everything in the provider, and threads `openItem` down so list rows navigate. Editing still writes only to the in-memory editor store (working set) — persistence/Publish (adapter `commit`) and create/delete/duplicate are the next slice.

**Tech Stack:** React 19, `@quoin/core` (`Adapter`, `resolveContentPath`, `parseDocument`), `@quoin/react` (editor store), `zustand`, Vitest 3 + jsdom + Testing Library 16 (async `findBy*`), tsup, Tailwind v4.

## Global Constraints

- **ESM-only**; `verbatimModuleSyntax` on — split `import type`/`export type` from value imports/exports exactly.
- **`noUncheckedIndexedAccess`** on — every `Record`/array index yields `T | undefined`; guard before use (esp. `def.fields[col]`, `item.data[col]`).
- **React 19**: hooks unconditional & top-level (load-state early-returns come AFTER all hook calls). In jsdom tests use Testing Library `fireEvent` (native events don't flush state) and `findBy*`/`await` for anything that appears after an async adapter read.
- **Async effects must guard against unmounted/stale updates** with a `cancelled` flag and a cleanup return; catch rejections into an `error` state — never let a read rejection go unhandled.
- **TDD**: failing test first, watch it fail, implement minimally, watch it pass, commit. Each task ends green (test + typecheck + lint).
- **Conventional Commits**; **Changesets** (one changeset for the slice).
- **No new third-party deps** — the data layer is built on the existing `@quoin/core` adapter contract. `@tanstack/react-table` (sort/search/pagination) is explicitly deferred (see Self-Review).
- **Dark mode never themes the canvas** — N/A here (admin chrome only).
- The editor store remains the **single source of truth** for field values; the adapter is read-only in this slice (loaded data seeds the store via `DocumentForm`; edits persist in the store across navigation and are NOT written back yet).

---

## File Structure

New, all under `packages/admin/src/`:

- `data/paths.ts` — `collectionListDir(name, def, locale?)` + `slugFromFilePath(path, dir)` (pure).
- `data/AdapterContext.tsx` — `AdapterProvider` + `useAdapter()`.
- `data/useDocument.ts` — read + parse one document → `DocumentLoad`.
- `data/useCollectionItems.ts` — list + read + parse a collection's items → `ItemsLoad`.
- `views/DocumentEditor.tsx` — load-state gate + `DocumentForm` seeded with loaded data.
- `views/ListView.tsx` — the real list table (extracted out of `views.tsx`).

Modified:

- `packages/admin/src/views/views.tsx` — `SingleDocumentView`/`ItemView` render `DocumentEditor`; the placeholder `ListView` is removed (moved to its own file); `HomeView`/`NotFoundView` unchanged (Task 7).
- `packages/admin/src/views/ViewRouter.tsx` — import `ListView` from `./ListView`; add `onOpenItem?` prop threaded to `ListView` (Task 7).
- `packages/admin/src/AdminApp.tsx` — add required `adapter` prop; wrap in `AdapterProvider`; pass `onOpenItem={router.openItem}` (Task 7).
- `packages/admin/src/views/ViewRouter.test.tsx` + `packages/admin/src/AdminApp.test.tsx` — provide an adapter, await async forms, add list/item coverage (Task 7).
- `packages/admin/src/index.ts` — export the data layer + `DocumentEditor`/`ListView` (Task 8).

---

### Task 1: Collection path helpers

**Files:**

- Create: `packages/admin/src/data/paths.ts`
- Test: `packages/admin/src/data/paths.test.ts`

**Interfaces:**

- Consumes: `CollectionDef` from `@quoin/core`.
- Produces:
  - `function collectionListDir(name: string, def: CollectionDef, locale?: string): string` — the directory holding a collection's item files (`def.path ?? content/<name>`, plus `/<locale>` when `def.i18n` and a locale is given).
  - `function slugFromFilePath(path: string, dir: string): string` — the filename under `dir` with the `.json`/`.mdx` extension stripped.

- [ ] **Step 1: Write the failing test**

```ts
import type { CollectionDef } from '@quoin/core'
import { describe, expect, it } from 'vitest'
import { collectionListDir, slugFromFilePath } from './paths'

const posts: CollectionDef = {
  type: 'multiple',
  label: 'Blog',
  slug: { from: 'title' },
  fields: {},
}
const blog: CollectionDef = {
  type: 'multiple',
  label: 'Blog',
  path: 'src/content/blog',
  format: 'mdx',
  slug: { from: 'title' },
  i18n: true,
  fields: {},
}

describe('collectionListDir', () => {
  it('defaults to content/<name>', () => {
    expect(collectionListDir('posts', posts)).toBe('content/posts')
  })

  it('uses the configured path', () => {
    expect(collectionListDir('posts', blog)).toBe('src/content/blog')
  })

  it('appends the locale segment when i18n and a locale are given', () => {
    expect(collectionListDir('posts', blog, 'en')).toBe('src/content/blog/en')
  })

  it('ignores the locale when the collection is not i18n', () => {
    expect(collectionListDir('posts', posts, 'en')).toBe('content/posts')
  })
})

describe('slugFromFilePath', () => {
  it('strips the dir prefix and json extension', () => {
    expect(slugFromFilePath('content/posts/hello.json', 'content/posts')).toBe('hello')
  })

  it('strips the mdx extension', () => {
    expect(slugFromFilePath('src/content/blog/en/first-post.mdx', 'src/content/blog/en')).toBe(
      'first-post',
    )
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- paths`
Expected: FAIL — `Failed to resolve import './paths'`.

- [ ] **Step 3: Implement**

```ts
import type { CollectionDef } from '@quoin/core'

/** Directory that holds a collection's document/item files. */
export function collectionListDir(name: string, def: CollectionDef, locale?: string): string {
  const base = def.path ?? `content/${name}`
  return def.i18n && locale ? `${base}/${locale}` : base
}

/** The slug (filename without `.json`/`.mdx`) for a file path under `dir`. */
export function slugFromFilePath(path: string, dir: string): string {
  const prefix = dir.endsWith('/') ? dir : `${dir}/`
  const rest = path.startsWith(prefix) ? path.slice(prefix.length) : path
  return rest.replace(/\.(json|mdx)$/, '')
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- paths`
Expected: PASS.

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/data/paths.ts packages/admin/src/data/paths.test.ts
git commit -m "feat(admin): add collection path helpers for listing"
```

---

### Task 2: Adapter context

**Files:**

- Create: `packages/admin/src/data/AdapterContext.tsx`
- Test: `packages/admin/src/data/AdapterContext.test.tsx`

**Interfaces:**

- Consumes: `Adapter` from `@quoin/core`; `createMemoryAdapter` (from `@quoin/core`) in the test.
- Produces:
  - `function AdapterProvider(props: { adapter: Adapter; children: ReactNode }): ReactNode`
  - `function useAdapter(): Adapter` — throws if used outside the provider.
  - `interface AdapterProviderProps`

- [ ] **Step 1: Write the failing test**

```tsx
import { createMemoryAdapter } from '@quoin/core'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AdapterProvider, useAdapter } from './AdapterContext'

afterEach(cleanup)

function Probe() {
  const adapter = useAdapter()
  return <span data-testid="probe">{typeof adapter.read}</span>
}

describe('AdapterContext', () => {
  it('provides the adapter', () => {
    render(
      <AdapterProvider adapter={createMemoryAdapter()}>
        <Probe />
      </AdapterProvider>,
    )
    expect(screen.getByTestId('probe')).toHaveTextContent('function')
  })

  it('throws when used outside the provider', () => {
    expect(() => render(<Probe />)).toThrow(/AdapterProvider/)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- AdapterContext`
Expected: FAIL — `Failed to resolve import './AdapterContext'`.

- [ ] **Step 3: Implement**

```tsx
import type { Adapter } from '@quoin/core'
import { createContext, useContext, type ReactNode } from 'react'

const AdapterContext = createContext<Adapter | null>(null)

export interface AdapterProviderProps {
  adapter: Adapter
  children: ReactNode
}

export function AdapterProvider({ adapter, children }: AdapterProviderProps): ReactNode {
  return <AdapterContext.Provider value={adapter}>{children}</AdapterContext.Provider>
}

export function useAdapter(): Adapter {
  const adapter = useContext(AdapterContext)
  if (!adapter) {
    throw new Error('useAdapter must be used within an AdapterProvider')
  }
  return adapter
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- AdapterContext`
Expected: PASS.

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/data/AdapterContext.tsx packages/admin/src/data/AdapterContext.test.tsx
git commit -m "feat(admin): add adapter context"
```

---

### Task 3: `useDocument` hook

**Files:**

- Create: `packages/admin/src/data/useDocument.ts`
- Test: `packages/admin/src/data/useDocument.test.tsx`

**Interfaces:**

- Consumes: `useAdapter` (Task 2); `CollectionDef`, `DocumentData`, `resolveContentPath`, `parseDocument` from `@quoin/core`.
- Produces:
  - `type DocumentLoad = { status: 'loading' } | { status: 'ready'; data: DocumentData | undefined } | { status: 'error'; error: string }`
  - `function useDocument(name: string, def: CollectionDef, slug?: string, locale?: string): DocumentLoad` — reads `resolveContentPath(name, def, {slug, locale})`; a missing file (`read` → `null`) resolves to `{ status: 'ready', data: undefined }` (a new document); a parse/read rejection resolves to `{ status: 'error' }`.

- [ ] **Step 1: Write the failing test**

```tsx
import { createMemoryAdapter } from '@quoin/core'
import type { Adapter, CollectionDef } from '@quoin/core'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { AdapterProvider } from './AdapterContext'
import { useDocument } from './useDocument'

const home: CollectionDef = { type: 'single', label: 'Home', fields: {} }

function wrapper(adapter: Adapter) {
  return ({ children }: { children: ReactNode }) => (
    <AdapterProvider adapter={adapter}>{children}</AdapterProvider>
  )
}

describe('useDocument', () => {
  it('reads and parses an existing single document', async () => {
    const adapter = createMemoryAdapter({ 'content/home.json': JSON.stringify({ title: 'Hi' }) })
    const { result } = renderHook(() => useDocument('home', home), { wrapper: wrapper(adapter) })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current).toEqual({ status: 'ready', data: { title: 'Hi' } })
  })

  it('resolves to ready with undefined data when the file is missing', async () => {
    const { result } = renderHook(() => useDocument('home', home), {
      wrapper: wrapper(createMemoryAdapter()),
    })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current).toEqual({ status: 'ready', data: undefined })
  })

  it('resolves to error when the content cannot be parsed', async () => {
    const adapter = createMemoryAdapter({ 'content/home.json': '{ not json' })
    const { result } = renderHook(() => useDocument('home', home), { wrapper: wrapper(adapter) })
    await waitFor(() => expect(result.current.status).toBe('error'))
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- useDocument`
Expected: FAIL — `Failed to resolve import './useDocument'`.

- [ ] **Step 3: Implement**

```ts
import type { CollectionDef, DocumentData } from '@quoin/core'
import { parseDocument, resolveContentPath } from '@quoin/core'
import { useEffect, useState } from 'react'
import { useAdapter } from './AdapterContext'

export type DocumentLoad =
  | { status: 'loading' }
  | { status: 'ready'; data: DocumentData | undefined }
  | { status: 'error'; error: string }

export function useDocument(
  name: string,
  def: CollectionDef,
  slug?: string,
  locale?: string,
): DocumentLoad {
  const adapter = useAdapter()
  const [state, setState] = useState<DocumentLoad>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    setState({ status: 'loading' })
    const path = resolveContentPath(name, def, { slug, locale })
    adapter
      .read(path)
      .then((raw) => {
        if (cancelled) return
        const data = raw === null ? undefined : parseDocument(raw, def.format ?? 'json')
        setState({ status: 'ready', data })
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setState({ status: 'error', error: e instanceof Error ? e.message : String(e) })
      })
    return () => {
      cancelled = true
    }
  }, [adapter, name, def, slug, locale])

  return state
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- useDocument`
Expected: PASS.

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/data/useDocument.ts packages/admin/src/data/useDocument.test.tsx
git commit -m "feat(admin): add useDocument read hook"
```

---

### Task 4: `useCollectionItems` hook

**Files:**

- Create: `packages/admin/src/data/useCollectionItems.ts`
- Test: `packages/admin/src/data/useCollectionItems.test.tsx`

**Interfaces:**

- Consumes: `useAdapter` (Task 2); `collectionListDir`, `slugFromFilePath` (Task 1); `CollectionDef`, `DocumentData`, `parseDocument` from `@quoin/core`.
- Produces:
  - `interface CollectionItem { slug: string; data: DocumentData }`
  - `type ItemsLoad = { status: 'loading' } | { status: 'ready'; items: CollectionItem[] } | { status: 'error'; error: string }`
  - `function useCollectionItems(name: string, def: CollectionDef, locale?: string): ItemsLoad` — `adapter.list(dir)` then `read`+`parseDocument` each file (a `null` read yields `{}` data), returning items with their slugs.

- [ ] **Step 1: Write the failing test**

```tsx
import { createMemoryAdapter } from '@quoin/core'
import type { Adapter, CollectionDef } from '@quoin/core'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { AdapterProvider } from './AdapterContext'
import { useCollectionItems } from './useCollectionItems'

const posts: CollectionDef = {
  type: 'multiple',
  label: 'Blog',
  slug: { from: 'title' },
  fields: {},
}

function wrapper(adapter: Adapter) {
  return ({ children }: { children: ReactNode }) => (
    <AdapterProvider adapter={adapter}>{children}</AdapterProvider>
  )
}

describe('useCollectionItems', () => {
  it('lists, reads, and parses every item in the collection', async () => {
    const adapter = createMemoryAdapter({
      'content/posts/hello.json': JSON.stringify({ title: 'Hello' }),
      'content/posts/world.json': JSON.stringify({ title: 'World' }),
    })
    const { result } = renderHook(() => useCollectionItems('posts', posts), {
      wrapper: wrapper(adapter),
    })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    const state = result.current
    if (state.status !== 'ready') throw new Error('expected ready')
    const bySlug = Object.fromEntries(state.items.map((i) => [i.slug, i.data]))
    expect(bySlug).toEqual({ hello: { title: 'Hello' }, world: { title: 'World' } })
  })

  it('resolves to ready with an empty list when there are no files', async () => {
    const { result } = renderHook(() => useCollectionItems('posts', posts), {
      wrapper: wrapper(createMemoryAdapter()),
    })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    const state = result.current
    if (state.status !== 'ready') throw new Error('expected ready')
    expect(state.items).toEqual([])
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- useCollectionItems`
Expected: FAIL — `Failed to resolve import './useCollectionItems'`.

- [ ] **Step 3: Implement**

```ts
import type { CollectionDef, DocumentData } from '@quoin/core'
import { parseDocument } from '@quoin/core'
import { useEffect, useState } from 'react'
import { useAdapter } from './AdapterContext'
import { collectionListDir, slugFromFilePath } from './paths'

export interface CollectionItem {
  slug: string
  data: DocumentData
}

export type ItemsLoad =
  | { status: 'loading' }
  | { status: 'ready'; items: CollectionItem[] }
  | { status: 'error'; error: string }

export function useCollectionItems(name: string, def: CollectionDef, locale?: string): ItemsLoad {
  const adapter = useAdapter()
  const [state, setState] = useState<ItemsLoad>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    setState({ status: 'loading' })
    const dir = collectionListDir(name, def, locale)
    const format = def.format ?? 'json'
    adapter
      .list(dir)
      .then((paths) =>
        Promise.all(
          paths.map(async (p) => {
            const raw = await adapter.read(p)
            const data = raw === null ? {} : parseDocument(raw, format)
            return { slug: slugFromFilePath(p, dir), data }
          }),
        ),
      )
      .then((items) => {
        if (!cancelled) setState({ status: 'ready', items })
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setState({ status: 'error', error: e instanceof Error ? e.message : String(e) })
      })
    return () => {
      cancelled = true
    }
  }, [adapter, name, def, locale])

  return state
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- useCollectionItems`
Expected: PASS.

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/data/useCollectionItems.ts packages/admin/src/data/useCollectionItems.test.tsx
git commit -m "feat(admin): add useCollectionItems list hook"
```

---

### Task 5: `DocumentEditor`

**Files:**

- Create: `packages/admin/src/views/DocumentEditor.tsx`
- Test: `packages/admin/src/views/DocumentEditor.test.tsx`

**Interfaces:**

- Consumes: `useDocument` (Task 3); `DocumentForm` (`../form/DocumentForm`); `CollectionDef` from `@quoin/core`.
- Produces: `function DocumentEditor(props: DocumentEditorProps): ReactNode` where `DocumentEditorProps = { collection: string; def: CollectionDef; slug?: string }`. Shows `<p data-loading>` while loading, a `role="alert"` on error, otherwise renders `<DocumentForm>` with `docKey` = `collection` (single) or `${collection}/${slug}` (item) and `initialData` = the loaded data.

- [ ] **Step 1: Write the failing test**

```tsx
import { createMemoryAdapter } from '@quoin/core'
import type { CollectionDef } from '@quoin/core'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AdapterProvider } from '../data/AdapterContext'
import { AdminStoreProvider } from '../store/AdminStoreContext'
import { DocumentEditor } from './DocumentEditor'

afterEach(cleanup)

const home: CollectionDef = {
  type: 'single',
  label: 'Home',
  fields: { title: { type: 'text', label: 'Title' } },
}

function renderEditor(adapter = createMemoryAdapter()) {
  return render(
    <AdapterProvider adapter={adapter}>
      <AdminStoreProvider>
        <DocumentEditor collection="home" def={home} />
      </AdminStoreProvider>
    </AdapterProvider>,
  )
}

describe('DocumentEditor', () => {
  it('renders the form seeded with the loaded document', async () => {
    const adapter = createMemoryAdapter({
      'content/home.json': JSON.stringify({ title: 'Loaded' }),
    })
    renderEditor(adapter)
    expect(await screen.findByLabelText('Title')).toHaveValue('Loaded')
  })

  it('renders the form for a missing document (new)', async () => {
    renderEditor()
    expect(await screen.findByLabelText('Title')).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- DocumentEditor`
Expected: FAIL — `Failed to resolve import './DocumentEditor'`.

- [ ] **Step 3: Implement**

```tsx
import type { CollectionDef } from '@quoin/core'
import type { ReactNode } from 'react'
import { useDocument } from '../data/useDocument'
import { DocumentForm } from '../form/DocumentForm'

export interface DocumentEditorProps {
  collection: string
  def: CollectionDef
  slug?: string
}

export function DocumentEditor({ collection, def, slug }: DocumentEditorProps): ReactNode {
  const load = useDocument(collection, def, slug)

  if (load.status === 'loading') {
    return <p data-loading>Loading…</p>
  }
  if (load.status === 'error') {
    return (
      <p role="alert" className="text-destructive">
        {load.error}
      </p>
    )
  }

  const docKey = slug ? `${collection}/${slug}` : collection
  return (
    <DocumentForm
      collection={collection}
      def={def}
      docKey={docKey}
      slug={slug}
      initialData={load.data}
    />
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- DocumentEditor`
Expected: PASS.

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/views/DocumentEditor.tsx packages/admin/src/views/DocumentEditor.test.tsx
git commit -m "feat(admin): add DocumentEditor loading + seeding wrapper"
```

---

### Task 6: `ListView` table

**Files:**

- Create: `packages/admin/src/views/ListView.tsx`
- Test: `packages/admin/src/views/ListView.test.tsx`

**Interfaces:**

- Consumes: `useCollectionItems` (Task 4); `CollectionDef` from `@quoin/core`.
- Produces: `function ListView(props: ListViewProps): ReactNode` where `ListViewProps = { collection: string; def: CollectionDef; onOpenItem?: (collection: string, slug: string) => void }`. Renders `<section data-view="list" data-collection={collection}>` with an `<h1>`, a loading/error state, and a `<table>` of items. Columns come from `def.list.columns` (multiple collections) or `Object.keys(def.fields)`. Each item row (`data-item={slug}`) is keyboard-activatable (`role="button"`, `tabIndex={0}`, Enter/click) and calls `onOpenItem(collection, slug)`. An empty collection renders a single `data-empty` cell.

- [ ] **Step 1: Write the failing test**

```tsx
import { createMemoryAdapter } from '@quoin/core'
import type { CollectionDef } from '@quoin/core'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdapterProvider } from '../data/AdapterContext'
import { ListView } from './ListView'

afterEach(cleanup)

const posts: CollectionDef = {
  type: 'multiple',
  label: 'Blog',
  slug: { from: 'title' },
  list: { columns: ['title'] },
  fields: { title: { type: 'text', label: 'Title' } },
}

function renderList(adapter: ReturnType<typeof createMemoryAdapter>, onOpenItem = vi.fn()) {
  render(
    <AdapterProvider adapter={adapter}>
      <ListView collection="posts" def={posts} onOpenItem={onOpenItem} />
    </AdapterProvider>,
  )
  return { onOpenItem }
}

describe('ListView', () => {
  it('renders a row per item with the configured columns', async () => {
    const adapter = createMemoryAdapter({
      'content/posts/hello.json': JSON.stringify({ title: 'Hello' }),
    })
    renderList(adapter)
    expect(await screen.findByText('Hello')).toBeInTheDocument()
    // Column header uses the field label
    expect(screen.getByRole('columnheader', { name: 'Title' })).toBeInTheDocument()
  })

  it('calls onOpenItem when a row is clicked', async () => {
    const adapter = createMemoryAdapter({
      'content/posts/hello.json': JSON.stringify({ title: 'Hello' }),
    })
    const { onOpenItem } = renderList(adapter)
    const row = await screen.findByText('Hello')
    fireEvent.click(row.closest('[data-item]')!)
    expect(onOpenItem).toHaveBeenCalledWith('posts', 'hello')
  })

  it('renders an empty state when the collection has no items', async () => {
    renderList(createMemoryAdapter())
    expect(await screen.findByText(/no items/i)).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- ListView`
Expected: FAIL — `Failed to resolve import './ListView'`.

- [ ] **Step 3: Implement**

```tsx
import type { CollectionDef } from '@quoin/core'
import type { KeyboardEvent, ReactNode } from 'react'
import { useCollectionItems } from '../data/useCollectionItems'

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
  const load = useCollectionItems(collection, def)
  const columns = columnsFor(def)

  return (
    <section data-view="list" data-collection={collection}>
      <h1>{def.label}</h1>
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
            </tr>
          </thead>
          <tbody>
            {load.items.length === 0 ? (
              <tr>
                <td
                  data-empty
                  colSpan={columns.length || 1}
                  className="bg-muted px-3 py-1 text-center"
                >
                  No items yet.
                </td>
              </tr>
            ) : (
              load.items.map((item) => {
                const open = () => onOpenItem?.(collection, item.slug)
                return (
                  <tr
                    key={item.slug}
                    data-item={item.slug}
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
                        {formatCell(item.data[c])}
                      </td>
                    ))}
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

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- ListView`
Expected: PASS.

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/views/ListView.tsx packages/admin/src/views/ListView.test.tsx
git commit -m "feat(admin): add adapter-backed ListView table"
```

---

### Task 7: Wire views, ViewRouter, and AdminApp

**Files:**

- Modify: `packages/admin/src/views/views.tsx`
- Modify: `packages/admin/src/views/ViewRouter.tsx`
- Modify: `packages/admin/src/AdminApp.tsx`
- Modify: `packages/admin/src/views/ViewRouter.test.tsx`
- Modify: `packages/admin/src/AdminApp.test.tsx`

**Interfaces:**

- Consumes: `DocumentEditor` (Task 5); `ListView` (Task 6); `AdapterProvider` (Task 2); `Adapter` from `@quoin/core`.
- Produces: `AdminApp` gains a required `adapter` prop; `SingleDocumentView`/`ItemView` load via `DocumentEditor`; `ListView` rows navigate via `router.openItem`.

- [ ] **Step 1: Update `views.tsx`** — `SingleDocumentView`/`ItemView` render `DocumentEditor`; remove the old placeholder `ListView` (it now lives in `ListView.tsx`). Leave `HomeView` and `NotFoundView` exactly as they are.

Replace the `SingleDocumentView`, `ListView`, and `ItemView` exports with:

```tsx
import { DocumentEditor } from './DocumentEditor'

export function SingleDocumentView({
  collection,
  def,
}: {
  collection: string
  def: CollectionDef
}) {
  return (
    <section data-view="single" data-collection={collection}>
      <h1>{def.label}</h1>
      <DocumentEditor collection={collection} def={def} />
    </section>
  )
}

export function ItemView({
  collection,
  slug,
  def,
}: {
  collection: string
  slug: string
  def: CollectionDef
}) {
  return (
    <section data-view="item" data-collection={collection} data-slug={slug}>
      <h1>
        {def.label}: {slug}
      </h1>
      <DocumentEditor collection={collection} def={def} slug={slug} />
    </section>
  )
}
```

(Delete the old `ListView` function from `views.tsx`. Keep the `import type { CollectionDef } from '@quoin/core'` at the top.)

- [ ] **Step 2: Update `ViewRouter.tsx`** — import `ListView` from `./ListView`, add an `onOpenItem?` prop, thread it to `ListView`:

```tsx
import type { QuoinConfig } from '@quoin/core'
import type { AdminRoute } from '../nav/useAdminRouter'
import { ListView } from './ListView'
import { HomeView, ItemView, NotFoundView, SingleDocumentView } from './views'

export interface ViewRouterProps {
  config: QuoinConfig
  route: AdminRoute
  onOpenItem?: (collection: string, slug: string) => void
}

export function ViewRouter({ config, route, onOpenItem }: ViewRouterProps) {
  if (route.kind === 'home') return <HomeView />

  const def = config.collections[route.collection]
  if (!def) return <NotFoundView collection={route.collection} />

  if (route.kind === 'item') {
    return <ItemView collection={route.collection} slug={route.slug} def={def} />
  }
  return def.type === 'single' ? (
    <SingleDocumentView collection={route.collection} def={def} />
  ) : (
    <ListView collection={route.collection} def={def} onOpenItem={onOpenItem} />
  )
}
```

- [ ] **Step 3: Update `AdminApp.tsx`** — add the `adapter` prop, wrap in `AdapterProvider`, thread `onOpenItem`:

```tsx
import type { Adapter, QuoinConfig } from '@quoin/core'
import { AdapterProvider } from './data/AdapterContext'
import { buildAdminNav } from './nav/buildAdminNav'
import { useAdminRouter } from './nav/useAdminRouter'
import { AppShell } from './shell/AppShell'
import type { SidebarItem } from './shell/Sidebar'
import { AdminStoreProvider } from './store/AdminStoreContext'
import { ViewRouter } from './views/ViewRouter'

export interface AdminAppProps {
  config: QuoinConfig
  adapter: Adapter
}

export function AdminApp({ config, adapter }: AdminAppProps) {
  const router = useAdminRouter()
  const items: SidebarItem[] = buildAdminNav(config).map((nav) => ({
    id: nav.id,
    label: nav.label,
    onSelect: () => router.openCollection(nav.id),
  }))

  return (
    <AdapterProvider adapter={adapter}>
      <AdminStoreProvider>
        <AppShell items={items}>
          <ViewRouter config={config} route={router.route} onOpenItem={router.openItem} />
        </AppShell>
      </AdminStoreProvider>
    </AdapterProvider>
  )
}
```

- [ ] **Step 4: Update `ViewRouter.test.tsx`** — `SingleDocumentView`/`ItemView` now load via the adapter, so the router tree needs an `AdapterProvider` too, and the single-document form now appears asynchronously.

Change the `renderRouted` helper to wrap in both providers with a memory adapter, import `createMemoryAdapter`, and make the single-collection assertion await the form:

```tsx
import { createMemoryAdapter } from '@quoin/core'
// ... existing imports (createEditorStore, AdminStoreProvider, ReactNode) ...
import { AdapterProvider } from '../data/AdapterContext'

function renderRouted(ui: ReactNode) {
  return render(
    <AdapterProvider adapter={createMemoryAdapter()}>
      <AdminStoreProvider store={createEditorStore()}>{ui}</AdminStoreProvider>
    </AdapterProvider>,
  )
}
```

Keep the five original routing assertions (they check `data-view`, which the `<section>` renders synchronously — still valid). Change the single-document-form assertion to await it:

```tsx
it('renders a document form for a single collection', async () => {
  const { container } = renderRouted(
    <ViewRouter config={config} route={{ kind: 'collection', collection: 'home' }} />,
  )
  expect(container.querySelector('[data-view="single"]')).toBeInTheDocument()
  expect(await screen.findByLabelText('Title')).toBeInTheDocument()
})
```

(Add `screen` to the `@testing-library/react` import if missing. Ensure the `config.home` fixture has `fields: { title: { type: 'text', label: 'Title' } }` from the prior slice.)

- [ ] **Step 5: Update `AdminApp.test.tsx`** — `AdminApp` now requires an `adapter`; add coverage for list rows opening an item.

Provide an adapter to every render, await the single form, and add a list→item test. Set the `posts` fixture to declare a `title` field + list column, and seed the adapter with one post:

```tsx
import { createMemoryAdapter } from '@quoin/core'

// ...

const config: QuoinConfig = {
  collections: {
    home: { type: 'single', label: 'Home', fields: { title: { type: 'text', label: 'Title' } } },
    posts: {
      type: 'multiple',
      label: 'Blog',
      slug: { from: 'title' },
      list: { columns: ['title'] },
      fields: { title: { type: 'text', label: 'Title' } },
    },
  },
}

function renderApp(adapter = createMemoryAdapter()) {
  return render(<AdminApp config={config} adapter={adapter} />)
}
```

Update the three existing tests to use `renderApp(...)` instead of `render(<AdminApp config={config} />)`. The nav-render and list-routing tests need no other change. Change the single-collection test to await the field:

```tsx
it('renders the document form when a single collection is selected', async () => {
  const { container } = renderApp()
  fireEvent.click(within(screen.getByRole('navigation')).getByText('Home'))
  expect(await screen.findByLabelText('Title')).toBeInTheDocument()
  expect(container.querySelector('[data-document-form="home"]')).toBeInTheDocument()
})
```

Add a new end-to-end test — a seeded post lists and opens:

```tsx
it('lists items and opens one from a multiple collection', async () => {
  const adapter = createMemoryAdapter({
    'content/posts/hello.json': JSON.stringify({ title: 'Hello' }),
  })
  const { container } = renderApp(adapter)
  fireEvent.click(within(screen.getByRole('navigation')).getByText('Blog'))
  const row = await screen.findByText('Hello')
  fireEvent.click(row.closest('[data-item]')!)
  expect(container.querySelector('[data-view="item"]')).toBeInTheDocument()
  expect(container.querySelector('[data-document-form="posts/hello"]')).toBeInTheDocument()
})
```

- [ ] **Step 6: Run the affected tests (RED first where expected, then GREEN)**

Run: `pnpm --filter @quoin/admin test -- ViewRouter AdminApp`
Expected: after implementing Steps 1–3, both suites PASS, including the new list→item test.

- [ ] **Step 7: Full suite, typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: all pass.

```bash
git add packages/admin/src/views/views.tsx packages/admin/src/views/ViewRouter.tsx packages/admin/src/AdminApp.tsx packages/admin/src/views/ViewRouter.test.tsx packages/admin/src/AdminApp.test.tsx
git commit -m "feat(admin): wire adapter-backed list + item editing into the app"
```

---

### Task 8: Barrel + full verification + changeset

**Files:**

- Modify: `packages/admin/src/index.ts`

**Interfaces:**

- Produces: public exports for the data layer + `DocumentEditor` + `ListView`, and the updated `AdminApp` (now with an `adapter` prop).

- [ ] **Step 1: Append to `packages/admin/src/index.ts`** (keep existing exports)

```ts
// Data layer
export { AdapterProvider, useAdapter } from './data/AdapterContext'
export type { AdapterProviderProps } from './data/AdapterContext'
export { collectionListDir, slugFromFilePath } from './data/paths'
export { useDocument } from './data/useDocument'
export type { DocumentLoad } from './data/useDocument'
export { useCollectionItems } from './data/useCollectionItems'
export type { CollectionItem, ItemsLoad } from './data/useCollectionItems'
export { DocumentEditor } from './views/DocumentEditor'
export type { DocumentEditorProps } from './views/DocumentEditor'
export { ListView } from './views/ListView'
export type { ListViewProps } from './views/ListView'
export type { ViewRouterProps } from './views/ViewRouter'
```

(Note: `ViewRouter` is already exported from the prior slice; only its new `ViewRouterProps` type is added here. If `ViewRouterProps` did not previously exist as a named export, this is its first export — confirm the barrel has no duplicate `ViewRouter` value export.)

- [ ] **Step 2: Run the full package gate**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin build && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: all pass; `dist/index.js` + `dist/index.d.ts` + `dist/admin.css` produced.

- [ ] **Step 3: Run the workspace check (incl. frozen-lockfile sanity)**

Run: `pnpm check`
Expected: PASS across the workspace. Then run `pnpm install --frozen-lockfile` and confirm it exits 0 (no dependency changes this slice, so the lockfile must already match). If Knip flags any new export as unused, confirm it's re-exported from `index.ts`.

- [ ] **Step 4: Add a changeset and commit**

```bash
# .changeset/quoin-admin-list-and-item.md → '"@quoin/admin": minor'
# body: "admin data layer: adapter-backed reads power a ListView for multiple collections and load real content into the document editor for single documents and items; AdminApp now takes an `adapter` prop"
git add packages/admin/src/index.ts .changeset
git commit -m "feat(admin): expose data layer + list/item public API"
```

---

## Self-Review

**1. Spec coverage (§6 / §6.4 / §7):**

- Adapter is the storage seam (`list`/`read`) → `AdapterProvider`/`useAdapter` (Task 2) over the `@quoin/core` `Adapter` contract. ✓
- Per-collection `path`/`format`/`i18n` storage rules honored via `resolveContentPath` (single/item load) and `collectionListDir` (listing) (Tasks 1, 3, 4). ✓
- `single` opens the edit form directly with its stored content; `multiple` shows a list then opens an item to edit (Tasks 5, 6, 7). ✓
- List view v1: rows with configured `columns`, click-to-open, empty state (Task 6). ✓
- `openItem` (dead since the nav slice) is now wired end-to-end (Task 7, with an integration test). ✓

**2. Placeholder scan:** No TBD/TODO. Loading/error/empty states are real, tested UI. `formatCell` renders scalar columns; object columns fall back to compact JSON (adequate for v1 columns like `title`/`date`/`draft`).

**3. Type/name consistency:** `collectionListDir`/`slugFromFilePath` (Task 1) consumed by `useCollectionItems` (Task 4). `useAdapter` (Task 2) consumed by `useDocument`/`useCollectionItems` (Tasks 3, 4). `DocumentLoad`/`ItemsLoad` discriminants (`status`) matched by `DocumentEditor` (Task 5) and `ListView` (Task 6). `DocumentEditor` reuses `DocumentForm`'s existing props (`collection`, `def`, `docKey`, `slug`, `initialData`) from the prior slice. `ViewRouterProps.onOpenItem` (Task 7) matches `useAdminRouter().openItem` (`(collection, slug) => void`) and `ListViewProps.onOpenItem`. `AdminApp`'s new `adapter: Adapter` prop is provided through `AdapterProvider`.

**Deferred (explicit, each a later slice):**

- **`@tanstack/react-table`** sorting, search (`def.list.search`), and pagination (§6.4). This slice renders a plain semantic table with configured columns and click-to-open; the table is the seam tanstack slots into next. `def.list.sort`/`search` are read-ready in the config but not yet applied.
- **Write path** — create/delete/duplicate list actions and the working-set indicators + Publish/Discard + IndexedDB persistence (§6.2/§6.4). Editing loads and stages into the store but does not `commit` yet.
- **Custom-input `listCell`** rendering in columns, per-row status badges (draft/published), and per-document pending-change markers.
- **`richtext`/`blocks` and other non-scalar field types** in the loaded form (still render the tested "unsupported" placeholder from the prior slice).
- **i18n locale switcher** — the hooks accept a `locale` param but the admin has no locale UI yet.
