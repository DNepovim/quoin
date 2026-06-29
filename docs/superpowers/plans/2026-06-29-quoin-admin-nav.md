# @quoin/admin Views — Navigation & Routing (slice 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Drive the admin from `quoin.config`: build the sidebar menu from the configured collections, route between views (home → a `single` collection's document, or a `multiple` collection's list → an item), and compose it all into a top-level `AdminApp` that mounts inside the existing `AppShell`. The actual list table, document form + input registry, field sidebar, canvas/RichText integration, and publish UX are **deferred to their own follow-up plans** — this slice delivers the config→menu→routing frame those views plug into, with thin-but-real placeholder views so routing is testable now.

**Architecture:** `buildAdminNav(config)` maps `config.collections` to nav items. `useAdminRouter` holds the current `AdminRoute` (`home` | `collection` | `item`) and exposes navigation actions. `ViewRouter` renders the right view for the route (a `single` collection → `SingleDocumentView`; `multiple` → `ListView`; an item → `ItemView`; unknown → `NotFoundView`; home → `HomeView`) — these are placeholder components in this slice. `AdminApp({ config })` wires `buildAdminNav` into `AppShell`'s sidebar items (each `onSelect` navigates) and renders `ViewRouter` for the current route as the shell's content.

**Tech Stack:** React 19, `@quoin/core` (config/collection types), the existing `@quoin/admin` shell (`AppShell`, `SidebarItem`), Vitest 3 + `@testing-library/react` + jsdom.

**Spec:** `docs/superpowers/specs/2026-06-23-git-cms-visual-editor-design.md` (§6/§6.1 collections + admin config model: single opens the doc directly, multiple shows a list then an item).

## Global Constraints

- **Package:** `@quoin/admin`, React 19 peer, ESM. New code under `src/views/`. Re-adds `@quoin/core` as a dependency (the shell removed it as unused; this slice imports `QuoinConfig`/`CollectionDef` — a recorded follow-up now resolved).
- **Collection types drive routing (spec §6):** `single` → the document edit view directly (no list); `multiple` → a list view, then an item view. `buildAdminNav` preserves `config.collections` insertion order.
- **Views are placeholders in this slice** — `HomeView`/`SingleDocumentView`/`ListView`/`ItemView`/`NotFoundView` render a heading + a `data-view` marker + a "coming next" region. Each is the seam a later plan fills with the real table/form/field-sidebar. Don't build the table/form/inputs here.
- **No new heavy deps** — navigation/routing is plain React state (`useState`); no router library. react-hook-form/tanstack-table/the input registry arrive with the views that need them.
- **Test scope (jsdom):** `buildAdminNav` (pure), `useAdminRouter` (state transitions), `ViewRouter` (route → correct view), `AdminApp` (nav from config + clicking a nav item routes to the right view). Visual fidelity is browser/manual (shell already covers chrome).
- **Commits:** Conventional Commits.

## File structure

```
packages/admin/src/
  nav/buildAdminNav.ts        config.collections -> nav items
  nav/useAdminRouter.ts       AdminRoute state + actions
  views/views.tsx             HomeView / SingleDocumentView / ListView / ItemView / NotFoundView (placeholders)
  views/ViewRouter.tsx        route -> view
  AdminApp.tsx                AppShell + nav + ViewRouter
  index.ts                    barrel (extend)
```

---

### Task 1: Re-add `@quoin/core` dependency

**Files:**

- Modify: `packages/admin/package.json`

**Interfaces:**

- Produces: `@quoin/core` available to `@quoin/admin` for `QuoinConfig`/`CollectionDef` types.

- [ ] **Step 1: Add `@quoin/core` to `packages/admin/package.json` `dependencies`**

Add (keep existing `clsx`/`lucide-react`/`motion`/`tailwind-merge`):

```json
"@quoin/core": "workspace:*"
```

- [ ] **Step 2: Install**

Run: `pnpm install`
Expected: `@quoin/core` linked into `@quoin/admin`; lockfile updated.

- [ ] **Step 3: Verify a frozen install stays consistent**

Run: `pnpm install --frozen-lockfile`
Expected: exits 0 (the committed lockfile matches package.json — avoids the stale-lockfile issue from the shell branch).

- [ ] **Step 4: Commit**

```bash
git add packages/admin/package.json pnpm-lock.yaml
git commit -m "chore(admin): depend on @quoin/core for config types"
```

---

### Task 2: `buildAdminNav`

**Files:**

- Create: `packages/admin/src/nav/buildAdminNav.ts`
- Test: `packages/admin/src/nav/buildAdminNav.test.ts`

**Interfaces:**

- Consumes: `QuoinConfig`, `CollectionDef` (`@quoin/core`).
- Produces: `buildAdminNav(config): AdminNavItem[]` and `AdminNavItem { id; label; type }`. Used by `AdminApp` (Task 5).

- [ ] **Step 1: Write the failing test**

`packages/admin/src/nav/buildAdminNav.test.ts`:

```ts
import type { QuoinConfig } from '@quoin/core'
import { describe, expect, it } from 'vitest'
import { buildAdminNav } from './buildAdminNav'

const config: QuoinConfig = {
  collections: {
    home: { type: 'single', label: 'Home', fields: {} },
    posts: { type: 'multiple', label: 'Blog', slug: { from: 'title' }, fields: {} },
  },
}

describe('buildAdminNav', () => {
  it('maps collections to nav items in declaration order', () => {
    expect(buildAdminNav(config)).toEqual([
      { id: 'home', label: 'Home', type: 'single' },
      { id: 'posts', label: 'Blog', type: 'multiple' },
    ])
  })

  it('returns an empty list for no collections', () => {
    expect(buildAdminNav({ collections: {} })).toEqual([])
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @quoin/admin test -- buildAdminNav`
Expected: FAIL — cannot find module.

- [ ] **Step 3: Implement `packages/admin/src/nav/buildAdminNav.ts`**

```ts
import type { CollectionDef, QuoinConfig } from '@quoin/core'

export interface AdminNavItem {
  id: string
  label: string
  type: CollectionDef['type']
}

export function buildAdminNav(config: QuoinConfig): AdminNavItem[] {
  return Object.entries(config.collections).map(([id, def]) => ({
    id,
    label: def.label,
    type: def.type,
  }))
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @quoin/admin test -- buildAdminNav`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/admin/src/nav/buildAdminNav.ts packages/admin/src/nav/buildAdminNav.test.ts
git commit -m "feat(admin): build sidebar nav from quoin.config collections"
```

---

### Task 3: `useAdminRouter`

**Files:**

- Create: `packages/admin/src/nav/useAdminRouter.ts`
- Test: `packages/admin/src/nav/useAdminRouter.test.tsx`

**Interfaces:**

- Produces: `AdminRoute` (union), `AdminRouter` (interface), `useAdminRouter(initial?)` → `{ route, openCollection, openItem, goHome }`. Consumed by `AdminApp`/`ViewRouter`.

- [ ] **Step 1: Write the failing test**

`packages/admin/src/nav/useAdminRouter.test.tsx`:

```tsx
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useAdminRouter } from './useAdminRouter'

describe('useAdminRouter', () => {
  it('starts at home and navigates', () => {
    const { result } = renderHook(() => useAdminRouter())
    expect(result.current.route).toEqual({ kind: 'home' })

    act(() => result.current.openCollection('posts'))
    expect(result.current.route).toEqual({ kind: 'collection', collection: 'posts' })

    act(() => result.current.openItem('posts', 'hello'))
    expect(result.current.route).toEqual({ kind: 'item', collection: 'posts', slug: 'hello' })

    act(() => result.current.goHome())
    expect(result.current.route).toEqual({ kind: 'home' })
  })

  it('honors an initial route', () => {
    const { result } = renderHook(() => useAdminRouter({ kind: 'collection', collection: 'home' }))
    expect(result.current.route).toEqual({ kind: 'collection', collection: 'home' })
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @quoin/admin test -- useAdminRouter`
Expected: FAIL — cannot find module.

- [ ] **Step 3: Implement `packages/admin/src/nav/useAdminRouter.ts`**

```ts
import { useCallback, useMemo, useState } from 'react'

export type AdminRoute =
  | { kind: 'home' }
  | { kind: 'collection'; collection: string }
  | { kind: 'item'; collection: string; slug: string }

export interface AdminRouter {
  route: AdminRoute
  openCollection: (collection: string) => void
  openItem: (collection: string, slug: string) => void
  goHome: () => void
}

export function useAdminRouter(initial: AdminRoute = { kind: 'home' }): AdminRouter {
  const [route, setRoute] = useState<AdminRoute>(initial)
  const openCollection = useCallback(
    (collection: string) => setRoute({ kind: 'collection', collection }),
    [],
  )
  const openItem = useCallback(
    (collection: string, slug: string) => setRoute({ kind: 'item', collection, slug }),
    [],
  )
  const goHome = useCallback(() => setRoute({ kind: 'home' }), [])
  return useMemo(
    () => ({ route, openCollection, openItem, goHome }),
    [route, openCollection, openItem, goHome],
  )
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @quoin/admin test -- useAdminRouter`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/admin/src/nav/useAdminRouter.ts packages/admin/src/nav/useAdminRouter.test.tsx
git commit -m "feat(admin): add admin route state hook"
```

---

### Task 4: Placeholder views + `ViewRouter`

**Files:**

- Create: `packages/admin/src/views/views.tsx`
- Create: `packages/admin/src/views/ViewRouter.tsx`
- Test: `packages/admin/src/views/ViewRouter.test.tsx`

**Interfaces:**

- Consumes: `QuoinConfig`/`CollectionDef` (`@quoin/core`), `AdminRoute` (Task 3).
- Produces: placeholder views `HomeView`, `SingleDocumentView`, `ListView`, `ItemView`, `NotFoundView` (each renders a `data-view` marker + heading), and `ViewRouter({ config, route })` selecting the view. Each placeholder is the seam a later plan fills.

- [ ] **Step 1: Write the failing test**

`packages/admin/src/views/ViewRouter.test.tsx`:

```tsx
import type { QuoinConfig } from '@quoin/core'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ViewRouter } from './ViewRouter'

const config: QuoinConfig = {
  collections: {
    home: { type: 'single', label: 'Home', fields: {} },
    posts: { type: 'multiple', label: 'Blog', slug: { from: 'title' }, fields: {} },
  },
}

function view(container: HTMLElement) {
  return container.querySelector('[data-view]')?.getAttribute('data-view')
}

describe('ViewRouter', () => {
  it('home route → home view', () => {
    const { container } = render(<ViewRouter config={config} route={{ kind: 'home' }} />)
    expect(view(container)).toBe('home')
  })

  it('single collection → single document view', () => {
    const { container } = render(
      <ViewRouter config={config} route={{ kind: 'collection', collection: 'home' }} />,
    )
    expect(view(container)).toBe('single')
  })

  it('multiple collection → list view', () => {
    const { container } = render(
      <ViewRouter config={config} route={{ kind: 'collection', collection: 'posts' }} />,
    )
    expect(view(container)).toBe('list')
  })

  it('item route → item view', () => {
    const { container } = render(
      <ViewRouter config={config} route={{ kind: 'item', collection: 'posts', slug: 'hello' }} />,
    )
    expect(view(container)).toBe('item')
  })

  it('unknown collection → not-found view', () => {
    const { container } = render(
      <ViewRouter config={config} route={{ kind: 'collection', collection: 'nope' }} />,
    )
    expect(view(container)).toBe('not-found')
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @quoin/admin test -- ViewRouter`
Expected: FAIL — cannot find module.

- [ ] **Step 3: Implement `packages/admin/src/views/views.tsx`**

```tsx
import type { CollectionDef } from '@quoin/core'

export function HomeView() {
  return (
    <section data-view="home">
      <h1>Quoin admin</h1>
      <p className="text-muted">Select a collection from the sidebar.</p>
    </section>
  )
}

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
      <p className="text-muted">Document editor — coming in a later plan.</p>
    </section>
  )
}

export function ListView({ collection, def }: { collection: string; def: CollectionDef }) {
  return (
    <section data-view="list" data-collection={collection}>
      <h1>{def.label}</h1>
      <p className="text-muted">List view — coming in a later plan.</p>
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
      <p className="text-muted">Item editor — coming in a later plan.</p>
    </section>
  )
}

export function NotFoundView({ collection }: { collection: string }) {
  return (
    <section data-view="not-found">
      <h1>Not found</h1>
      <p className="text-muted">No collection “{collection}”.</p>
    </section>
  )
}
```

- [ ] **Step 4: Implement `packages/admin/src/views/ViewRouter.tsx`**

```tsx
import type { QuoinConfig } from '@quoin/core'
import type { AdminRoute } from '../nav/useAdminRouter'
import { HomeView, ItemView, ListView, NotFoundView, SingleDocumentView } from './views'

export function ViewRouter({ config, route }: { config: QuoinConfig; route: AdminRoute }) {
  if (route.kind === 'home') return <HomeView />

  const def = config.collections[route.collection]
  if (!def) return <NotFoundView collection={route.collection} />

  if (route.kind === 'item') {
    return <ItemView collection={route.collection} slug={route.slug} def={def} />
  }
  return def.type === 'single' ? (
    <SingleDocumentView collection={route.collection} def={def} />
  ) : (
    <ListView collection={route.collection} def={def} />
  )
}
```

- [ ] **Step 5: Run to verify it passes**

Run: `pnpm --filter @quoin/admin test -- ViewRouter`
Expected: PASS (all five route→view mappings).

- [ ] **Step 6: Commit**

```bash
git add packages/admin/src/views
git commit -m "feat(admin): add placeholder views + ViewRouter (route → view)"
```

---

### Task 5: `AdminApp`

**Files:**

- Create: `packages/admin/src/AdminApp.tsx`
- Test: `packages/admin/src/AdminApp.test.tsx`

**Interfaces:**

- Consumes: `AppShell`/`SidebarItem` (`./shell/AppShell`, `./shell/Sidebar`), `buildAdminNav` (Task 2), `useAdminRouter` (Task 3), `ViewRouter` (Task 4), `QuoinConfig` (`@quoin/core`).
- Produces: `AdminApp({ config })` — the top-level admin: nav from config wired to router actions, `ViewRouter` rendered as `AppShell` content. `AdminAppProps` exported.

- [ ] **Step 1: Write the failing test**

`packages/admin/src/AdminApp.test.tsx`:

```tsx
import type { QuoinConfig } from '@quoin/core'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AdminApp } from './AdminApp'

const config: QuoinConfig = {
  collections: {
    home: { type: 'single', label: 'Home', fields: {} },
    posts: { type: 'multiple', label: 'Blog', slug: { from: 'title' }, fields: {} },
  },
}

function currentView(container: HTMLElement) {
  return container.querySelector('[data-view]')?.getAttribute('data-view')
}

describe('AdminApp', () => {
  it('renders nav from config and starts on the home view', () => {
    const { container } = render(<AdminApp config={config} />)
    const nav = screen.getByRole('navigation')
    expect(within(nav).getByText('Home')).toBeInTheDocument()
    expect(within(nav).getByText('Blog')).toBeInTheDocument()
    expect(currentView(container)).toBe('home')
  })

  it('clicking a multiple collection routes to its list view', () => {
    const { container } = render(<AdminApp config={config} />)
    within(screen.getByRole('navigation')).getByText('Blog').click()
    expect(currentView(container)).toBe('list')
  })

  it('clicking a single collection routes to its document view', () => {
    const { container } = render(<AdminApp config={config} />)
    within(screen.getByRole('navigation')).getByText('Home').click()
    expect(currentView(container)).toBe('single')
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @quoin/admin test -- AdminApp`
Expected: FAIL — cannot find module.

- [ ] **Step 3: Implement `packages/admin/src/AdminApp.tsx`**

```tsx
import type { QuoinConfig } from '@quoin/core'
import { buildAdminNav } from './nav/buildAdminNav'
import { useAdminRouter } from './nav/useAdminRouter'
import { AppShell } from './shell/AppShell'
import type { SidebarItem } from './shell/Sidebar'
import { ViewRouter } from './views/ViewRouter'

export interface AdminAppProps {
  config: QuoinConfig
}

export function AdminApp({ config }: AdminAppProps) {
  const router = useAdminRouter()
  const items: SidebarItem[] = buildAdminNav(config).map((nav) => ({
    id: nav.id,
    label: nav.label,
    onSelect: () => router.openCollection(nav.id),
  }))

  return (
    <AppShell items={items}>
      <ViewRouter config={config} route={router.route} />
    </AppShell>
  )
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @quoin/admin test -- AdminApp`
Expected: PASS — nav from config; default home; clicking Blog → list; clicking Home → single.

- [ ] **Step 5: Commit**

```bash
git add packages/admin/src/AdminApp.tsx packages/admin/src/AdminApp.test.tsx
git commit -m "feat(admin): add AdminApp wiring config nav + routing into AppShell"
```

---

### Task 6: Barrel + full verification + changeset

**Files:**

- Modify: `packages/admin/src/index.ts`

**Interfaces:**

- Produces: public exports for `AdminApp`, the nav helpers, the router, and `ViewRouter`/views + their types.

- [ ] **Step 1: Append to `packages/admin/src/index.ts`** (keep existing shell exports)

```ts
// Admin app + navigation
export { AdminApp } from './AdminApp'
export type { AdminAppProps } from './AdminApp'
export { buildAdminNav } from './nav/buildAdminNav'
export type { AdminNavItem } from './nav/buildAdminNav'
export { useAdminRouter } from './nav/useAdminRouter'
export type { AdminRoute, AdminRouter } from './nav/useAdminRouter'
export { ViewRouter } from './views/ViewRouter'
```

- [ ] **Step 2: Run the full package gate**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin build && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: all pass; `dist/index.js` + `dist/index.d.ts` + `dist/admin.css` produced.

- [ ] **Step 3: Run the workspace check (incl. frozen-lockfile sanity)**

Run: `pnpm check`
Expected: PASS across the workspace. Then also run `pnpm install --frozen-lockfile` and confirm it exits 0 (the lockfile committed in Task 1 matches `package.json` — don't repeat the shell branch's stale-lockfile miss). If Knip flags any new export as unused, confirm it's re-exported from `index.ts` (entry exports aren't reported).

- [ ] **Step 4: Add a changeset and commit**

```bash
# .changeset/quoin-admin-nav.md → '"@quoin/admin": minor'
# body: "admin navigation: config-driven sidebar menu + view routing (single/multiple/item), with placeholder views"
git add packages/admin/src/index.ts .changeset
git commit -m "feat(admin): expose AdminApp + navigation public API"
```

---

## Self-Review

**Spec coverage (§6/§6.1):**

- Collections from `quoin.config` become the sidebar menu → Tasks 2, 5. ✓
- `single` opens the document view directly; `multiple` shows a list (then an item) — routing reflects the type → Tasks 3, 4. ✓
- `AdminApp` composes the existing `AppShell` (shell merged on main) with config nav + routed content → Task 5. ✓
- Re-adds `@quoin/core` (the shell branch's recorded follow-up) → Task 1. ✓
- **Deferred (stated):** the real `ListView` table (tanstack-table + adapter reads, §6.4), the document form + input registry + field sidebar (§6.1), react-hook-form, canvas/RichText integration for `blocks` fields, and the working-set/Publish UX (§6.2/§6.3). Each is a follow-up plan; the placeholder views are their seams.

**Placeholder scan:** No TBD/TODO. The placeholder views are an explicit, scoped decomposition (slice 1 of the admin views), each with a `data-view` marker that tests assert and a later plan replaces — not vacuous stubs.

**Type/name consistency:** `AdminNavItem` (Task 2) feeds `AdminApp` (Task 5) which maps it to `SidebarItem` ({id,label,onSelect}) from the shell. `AdminRoute`/`AdminRouter` (Task 3) consumed by `ViewRouter` (Task 4) and `AdminApp` (Task 5). `ViewRouter`'s `{config, route}` props match `AdminApp`'s usage. `QuoinConfig`/`CollectionDef` come from `@quoin/core` as merged on main (single/multiple discriminant on `type`; `def.label`; `multiple` has `slug`). Barrel names (Task 6) exist in their modules and don't disturb the shell exports.
