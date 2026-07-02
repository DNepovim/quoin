# Quoin Admin — Iframe Canvas Host Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Render the blocks-field canvas inside a style-isolated iframe that loads the site's own CSS, so blocks in the editor look like the real website instead of inheriting the admin chrome.

**Architecture:** `@quoin/react` already ships `CanvasFrame` — an iframe that portals its children into the iframe body and injects stylesheet `<link>`s into the iframe head. This slice wraps the admin's `BlockCanvas` in a `CanvasFrame`, feeding it site-stylesheet hrefs from a new `CanvasStylesProvider`/`useCanvasStyles` context (supplied by the app via a new `AdminApp` `canvasStyles` prop, like the block registry). The block tests move their queries from the top document into the iframe's `contentDocument`. The `apps/demo` showcase gets a real `site.css` so the win is visible. **Scope note:** the whole `BlockCanvas` (including the per-block ↑↓+✕ controls) moves inside the iframe this slice; relocating controls to admin chrome _outside_ the frame, and auto-sizing the iframe height, are follow-ups.

**Tech Stack:** React 19 (`createPortal` into iframe), `@quoin/react` (`CanvasFrame`, `BlockCanvas`, `useBlockList`), `@quoin/core`, Vitest 3 + jsdom + Testing Library 16 (query the iframe `contentDocument`), tsup, Tailwind v4, Vite (demo).

## Global Constraints

- **ESM-only**; `verbatimModuleSyntax` on — split `import type`/`export type` from value imports/exports exactly.
- **`noUncheckedIndexedAccess`** on.
- **React 19**: hooks unconditional & top-level.
- **Iframe testing:** blocks now render into the iframe's `contentDocument.body` (via `createPortal`), NOT the top document — so tests must query inside the iframe and `await` the portal mount (the iframe body is set in a `CanvasFrame` effect). Use a shared helper: get `container.querySelector('iframe[data-quoin-canvas]')`, then `within(iframe.contentDocument.body)`, wrapped in `waitFor`/`findBy`. Mirror `packages/react/src/canvas/CanvasFrame.test.tsx`.
- Block control buttons fire via React's synthetic events across the portal (event bubbling follows the React tree, not the DOM tree), so `fireEvent.click` on a control inside the iframe still updates the store. Assert store state after the click.
- **TDD**: failing test first, watch it fail, implement minimally, watch it pass, commit. Each task ends green (test + typecheck + lint).
- **Conventional Commits**; **Changesets** (one `@quoin/admin` minor; the demo app is private → no changeset).

---

## File Structure

New:

- `packages/admin/src/blocks/CanvasStylesContext.tsx` — `CanvasStylesProvider` + `useCanvasStyles()`.
- `packages/admin/src/blocks/CanvasStylesContext.test.tsx`
- `apps/demo/public/site.css` — a sample "site" stylesheet for the demo canvas (Task 5).

Modified:

- `packages/admin/src/form/inputs/BlocksInput.tsx` — wrap `BlockCanvas` in `CanvasFrame` (Task 2).
- `packages/admin/src/form/inputs/BlocksInput.test.tsx` — query the iframe (Task 2).
- `packages/admin/src/form/Field.blocks.test.tsx` — query the iframe (Task 2).
- `packages/admin/src/AdminApp.tsx` — add `canvasStyles?: string[]` prop + `CanvasStylesProvider` (Task 3).
- `packages/admin/src/AdminApp.test.tsx` — blocks e2e queries the iframe + a styles-injection assertion (Tasks 2–3).
- `packages/admin/src/index.ts` — export the canvas-styles API (Task 4).
- `apps/demo/src/App.tsx` — pass `canvasStyles={['/site.css']}` (Task 5).

---

### Task 1: Canvas styles context

**Files:**

- Create: `packages/admin/src/blocks/CanvasStylesContext.tsx`
- Test: `packages/admin/src/blocks/CanvasStylesContext.test.tsx`

**Interfaces:**

- Produces:
  - `interface CanvasStylesProviderProps { styles?: string[]; children: ReactNode }`
  - `function CanvasStylesProvider(props): ReactNode` — provides `styles` (default `[]`).
  - `function useCanvasStyles(): string[]` — returns the provided hrefs, or `[]` with no provider (no throw).

- [ ] **Step 1: Write the failing test**

```tsx
// packages/admin/src/blocks/CanvasStylesContext.test.tsx
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { CanvasStylesProvider, useCanvasStyles } from './CanvasStylesContext'

afterEach(cleanup)

function Probe() {
  const styles = useCanvasStyles()
  return <span data-testid="probe">{styles.join(',')}</span>
}

describe('CanvasStylesContext', () => {
  it('provides the stylesheet hrefs', () => {
    render(
      <CanvasStylesProvider styles={['/site.css', '/fonts.css']}>
        <Probe />
      </CanvasStylesProvider>,
    )
    expect(screen.getByTestId('probe')).toHaveTextContent('/site.css,/fonts.css')
  })

  it('defaults to empty with no provider', () => {
    render(<Probe />)
    expect(screen.getByTestId('probe')).toHaveTextContent('')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- CanvasStylesContext`
Expected: FAIL — `Failed to resolve import './CanvasStylesContext'`.

- [ ] **Step 3: Implement**

```tsx
// packages/admin/src/blocks/CanvasStylesContext.tsx
import { createContext, useContext, type ReactNode } from 'react'

const EMPTY: string[] = []
const CanvasStylesContext = createContext<string[]>(EMPTY)

export interface CanvasStylesProviderProps {
  styles?: string[]
  children: ReactNode
}

export function CanvasStylesProvider({
  styles = EMPTY,
  children,
}: CanvasStylesProviderProps): ReactNode {
  return <CanvasStylesContext.Provider value={styles}>{children}</CanvasStylesContext.Provider>
}

export function useCanvasStyles(): string[] {
  return useContext(CanvasStylesContext)
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- CanvasStylesContext`
Expected: PASS.

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/blocks/CanvasStylesContext.tsx packages/admin/src/blocks/CanvasStylesContext.test.tsx
git commit -m "feat(admin): add canvas styles context"
```

---

### Task 2: Render `BlocksInput`'s canvas inside a `CanvasFrame`

**Files:**

- Modify: `packages/admin/src/form/inputs/BlocksInput.tsx`
- Modify: `packages/admin/src/form/inputs/BlocksInput.test.tsx`
- Modify: `packages/admin/src/form/Field.blocks.test.tsx`
- Modify: `packages/admin/src/AdminApp.test.tsx` (only the existing blocks e2e test's query)

**Interfaces:**

- Consumes: `CanvasFrame` from `@quoin/react`; `useCanvasStyles` (Task 1).
- Produces: `BlocksInput` renders `<CanvasFrame styles={useCanvasStyles()}>` wrapping the `<BlockCanvas>`; the palette stays outside the frame (admin chrome). Blocks now live in the iframe `contentDocument`.

- [ ] **Step 1: Update the block tests to query the iframe** (they will fail until Step 3).

Add this helper near the top of `BlocksInput.test.tsx` (after imports) and use it wherever the tests previously queried blocks via `screen`:

```tsx
async function frame(container: HTMLElement): Promise<HTMLElement> {
  const iframe = container.querySelector('iframe[data-quoin-canvas]') as HTMLIFrameElement | null
  if (!iframe) throw new Error('no canvas iframe')
  await waitFor(() => expect(iframe.contentDocument?.body).toBeTruthy())
  return iframe.contentDocument!.body
}
```

Rewrite the three `BlocksInput` tests to (a) capture `container` from `render`, and (b) query inside the frame. For example:

```tsx
it('renders each block instance via the registry', async () => {
  const { container } = setup([{ block: 'hero', id: 'a' }])
  const body = await frame(container)
  expect(await within(body).findByTestId('hero-block')).toBeInTheDocument()
})

it('adds a block from the palette (bootstraps an empty field)', async () => {
  const { names, container } = setup([])
  // the palette lives OUTSIDE the iframe (admin chrome) — query it via screen
  fireEvent.click(screen.getByRole('button', { name: /add hero/i }))
  await waitFor(() => expect(names()).toEqual(['hero']))
  await frame(container) // sanity: the frame exists
})

it('removes a block via its controls', async () => {
  const { names, container } = setup([
    { block: 'hero', id: 'a' },
    { block: 'hero', id: 'b' },
  ])
  const body = await frame(container)
  const row = await within(body).findByTestId('block-a')
  fireEvent.click(within(row).getByRole('button', { name: /remove/i }))
  await waitFor(() => expect(names()).toHaveLength(1))
})
```

Make `setup(...)` return `container` (spread `render(...)`). Ensure `waitFor` and `within` are imported from `@testing-library/react`.

In `Field.blocks.test.tsx`, change the assertion to look inside the frame:

```tsx
it('renders the block canvas for a blocks field with the docKey wired through', async () => {
  // ...existing store/render setup, capturing `container`...
  const iframe = container.querySelector('iframe[data-quoin-canvas]') as HTMLIFrameElement
  await waitFor(() => expect(iframe.contentDocument?.body).toBeTruthy())
  expect(await within(iframe.contentDocument!.body).findByTestId('hero-block')).toBeInTheDocument()
})
```

In `AdminApp.test.tsx`, the existing "renders a blocks field with the provided registry" test must query the iframe too:

```tsx
it('renders a blocks field with the provided registry', async () => {
  // ...existing render + nav click...
  const iframe = document.querySelector('iframe[data-quoin-canvas]') as HTMLIFrameElement | null
  await waitFor(() => expect(iframe?.contentDocument?.body).toBeTruthy())
  expect(await within(iframe!.contentDocument!.body).findByTestId('hero-block')).toBeInTheDocument()
})
```

(Import `within`/`waitFor` in `AdminApp.test.tsx` if not already present.)

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm --filter @quoin/admin test -- BlocksInput Field.blocks AdminApp`
Expected: FAIL — no `iframe[data-quoin-canvas]` yet (BlocksInput renders the canvas inline). This confirms the tests now require the frame.

- [ ] **Step 3: Wrap the canvas in `CanvasFrame`**

Edit `packages/admin/src/form/inputs/BlocksInput.tsx`. Add the imports and wrap `<BlockCanvas>`:

```tsx
import { BlockCanvas, CanvasFrame, useBlockList } from '@quoin/react'
import type { BlockInstance } from '@quoin/react'
import type { ReactNode } from 'react'
import { useBlockRegistry } from '../../blocks/BlockRegistryContext'
import { useCanvasStyles } from '../../blocks/CanvasStylesContext'
import { useEditorStore } from '../../store/AdminStoreContext'
import type { BuiltinInputProps } from './builtins'

function newInstance(block: string): BlockInstance {
  return { block, id: crypto.randomUUID(), fields: {}, options: {} }
}

export function BlocksInput({ def, docKey }: BuiltinInputProps): ReactNode {
  const store = useEditorStore()
  const registry = useBlockRegistry()
  const styles = useCanvasStyles()
  const key = docKey ?? ''
  const path = def.name
  const { blocks, insert } = useBlockList(store, key, path)
  const names = Object.keys(registry)
  const first = names[0]

  return (
    <div data-blocks-input={def.name}>
      <div style={{ height: '28rem' }}>
        <CanvasFrame styles={styles}>
          <BlockCanvas
            store={store}
            docKey={key}
            mode="edit"
            registry={registry}
            blocksPath={path}
            makeDefaultBlock={first ? () => newInstance(first) : undefined}
          />
        </CanvasFrame>
      </div>
      <div data-block-palette>
        {names.map((name) => (
          <button
            key={name}
            type="button"
            className="border-border bg-card border px-3 py-1 font-mono text-sm"
            onClick={() => insert(blocks.length, newInstance(name))}
          >
            Add {name}
          </button>
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm --filter @quoin/admin test -- BlocksInput Field.blocks AdminApp`
Expected: PASS — blocks render inside the iframe body; the palette (outside the frame) still adds; per-block remove still updates the store through the portal.

If jsdom cannot render/query portaled content inside the iframe `contentDocument` (e.g., `contentDocument.body` never populates), STOP and report BLOCKED with the exact symptom — the whole approach depends on this working, and the `CanvasFrame` unit test already relies on `contentDocument` being present.

- [ ] **Step 5: Full suite, typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: all pass.

```bash
git add packages/admin/src/form/inputs/BlocksInput.tsx packages/admin/src/form/inputs/BlocksInput.test.tsx packages/admin/src/form/Field.blocks.test.tsx packages/admin/src/AdminApp.test.tsx
git commit -m "feat(admin): host the block canvas in a style-isolated iframe"
```

---

### Task 3: Wire `canvasStyles` into `AdminApp`

**Files:**

- Modify: `packages/admin/src/AdminApp.tsx`
- Modify: `packages/admin/src/AdminApp.test.tsx`

**Interfaces:**

- Consumes: `CanvasStylesProvider` (Task 1).
- Produces: `AdminApp` gains an optional `canvasStyles?: string[]` prop and wraps its tree in `<CanvasStylesProvider styles={canvasStyles}>`, so the block canvas iframe loads the app's site stylesheets.

- [ ] **Step 1: Add the styles-injection test to `AdminApp.test.tsx`**

Extend/duplicate the blocks e2e to pass `canvasStyles` and assert the iframe head gets the link:

```tsx
it('injects canvasStyles into the block canvas iframe', async () => {
  const blocksConfig = defineConfig({
    collections: {
      home: { type: 'single', label: 'Home', fields: { body: { type: 'blocks', label: 'Body' } } },
    },
  })
  const adapter = createMemoryAdapter({
    'content/home.json': JSON.stringify({ body: [{ block: 'hero', id: 'a' }] }),
  })
  render(
    <AdminApp
      config={blocksConfig}
      adapter={adapter}
      blocks={{ hero: Hero }}
      canvasStyles={['/site.css']}
    />,
  )
  fireEvent.click(within(screen.getByRole('navigation')).getByText('Home'))
  const iframe = document.querySelector('iframe[data-quoin-canvas]') as HTMLIFrameElement | null
  await waitFor(() =>
    expect(
      iframe?.contentDocument?.head.querySelector('link[rel="stylesheet"][href="/site.css"]'),
    ).toBeTruthy(),
  )
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- AdminApp`
Expected: FAIL — `AdminApp` has no `canvasStyles` prop, so the iframe head has no `/site.css` link.

- [ ] **Step 3: Implement**

In `packages/admin/src/AdminApp.tsx`, add the import, prop, and provider (nest inside `BlockRegistryProvider`, around the rest):

```tsx
import { CanvasStylesProvider } from './blocks/CanvasStylesContext'
```

```tsx
export interface AdminAppProps {
  config: QuoinConfig
  adapter: Adapter
  blocks?: BlockRegistry
  canvasStyles?: string[]
}

export function AdminApp({ config, adapter, blocks, canvasStyles }: AdminAppProps) {
  // ...unchanged items setup...
  return (
    <BlockRegistryProvider registry={blocks}>
      <CanvasStylesProvider styles={canvasStyles}>
        <AdapterProvider adapter={adapter}>
          <AdminStoreProvider>
            <AppShell items={items}>
              <PublishBar config={config} />
              <ViewRouter config={config} route={router.route} onOpenItem={router.openItem} />
            </AppShell>
          </AdminStoreProvider>
        </AdapterProvider>
      </CanvasStylesProvider>
    </BlockRegistryProvider>
  )
}
```

- [ ] **Step 4: Run the affected tests to verify they pass**

Run: `pnpm --filter @quoin/admin test -- AdminApp`
Expected: PASS (existing tests + the new styles-injection assertion; blocks e2e from Task 2 still green).

- [ ] **Step 5: Full suite, typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: all pass.

```bash
git add packages/admin/src/AdminApp.tsx packages/admin/src/AdminApp.test.tsx
git commit -m "feat(admin): accept canvasStyles for the block canvas iframe"
```

---

### Task 4: Barrel + full verification + changeset

**Files:**

- Modify: `packages/admin/src/index.ts`

**Interfaces:**

- Produces: public exports for the canvas-styles context.

- [ ] **Step 1: Append to `packages/admin/src/index.ts`** (keep existing exports)

```ts
export { CanvasStylesProvider, useCanvasStyles } from './blocks/CanvasStylesContext'
export type { CanvasStylesProviderProps } from './blocks/CanvasStylesContext'
```

- [ ] **Step 2: Run the full package gate**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin build && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: all pass; `dist/index.js` + `dist/index.d.ts` + `dist/admin.css` produced.

- [ ] **Step 3: Run the workspace check**

Run: `pnpm check`
Expected: PASS. Then `pnpm install --frozen-lockfile` exit 0 (no dep changes). If Knip flags `useCanvasStyles`/`CanvasStylesProvider` as unused, confirm they're re-exported from `index.ts`.

- [ ] **Step 4: Add a changeset and commit**

```bash
# .changeset/quoin-admin-iframe-canvas.md → '"@quoin/admin": minor'
# body: "admin: the blocks-field canvas now renders inside a style-isolated iframe that loads the site's own CSS (via a new AdminApp `canvasStyles` prop + CanvasStylesProvider), so blocks look like the real website in the editor"
git add packages/admin/src/index.ts .changeset
git commit -m "feat(admin): expose the canvas styles API"
```

---

### Task 5: Demo showcase — a real site stylesheet in the canvas

**Files:**

- Create: `apps/demo/public/site.css`
- Modify: `apps/demo/src/App.tsx`

**Interfaces:**

- Consumes: `AdminApp`'s new `canvasStyles` prop (Task 3).
- Produces: the demo's block canvas loads `/site.css`, so the Hero/Feature blocks render with website styling (visibly distinct from the admin's monospace chrome).

- [ ] **Step 1: Create `apps/demo/public/site.css`**

A minimal "website" stylesheet, intentionally different from the admin's Strelka mono look:

```css
/* Sample site styles loaded into the block canvas iframe. */
body {
  margin: 0;
  padding: 1.5rem;
  font-family: Georgia, 'Times New Roman', serif;
  color: #1a1a1a;
  background: #ffffff;
  line-height: 1.6;
}
h1 {
  font-family: 'Helvetica Neue', Arial, sans-serif;
  font-size: 2.75rem;
  letter-spacing: -0.02em;
}
h2 {
  font-family: 'Helvetica Neue', Arial, sans-serif;
  font-size: 1.75rem;
}
p {
  font-size: 1.125rem;
  color: #333;
}
```

- [ ] **Step 2: Pass `canvasStyles` in `apps/demo/src/App.tsx`**

Update the `<AdminApp>` render:

```tsx
export function App() {
  return (
    <AdminApp config={config} adapter={adapter} blocks={registry} canvasStyles={['/site.css']} />
  )
}
```

- [ ] **Step 3: Verify the demo builds**

Run: `pnpm --filter @quoin/admin build && pnpm --filter @quoin/demo build`
Expected: both succeed; `apps/demo/dist/site.css` is emitted (public asset copied), and `dist/index.html` builds.

- [ ] **Step 4: Commit**

```bash
git add apps/demo/public/site.css apps/demo/src/App.tsx
git commit -m "feat(demo): load a site stylesheet into the block canvas"
```

Then note in the handoff that `pnpm --filter @quoin/demo dev` shows the Home page's blocks rendered in the serif "site" styling inside the iframe, distinct from the admin chrome.

---

## Self-Review

**1. Spec coverage (§5 / §5.1):**

- The block canvas renders inside a **style-isolated iframe** loading the site's real CSS → `BlocksInput` wraps `BlockCanvas` in `CanvasFrame`, styles from `useCanvasStyles` (Tasks 1–3). ✓
- **Dark mode never themes the canvas** (§5.1): the iframe is a separate document; the admin's `.quoin-admin`/`.dark` classes don't cross the boundary — the iframe only gets the injected site stylesheets. This slice structurally enforces that isolation. ✓
- The app supplies the canvas stylesheets (the admin builds inside the user's project, §3.3) via `AdminApp`'s `canvasStyles` prop (Task 3), demonstrated in the demo (Task 5). ✓

**2. Placeholder scan:** No TBD/TODO. The fixed `28rem` iframe height is an explicit interim (auto-resize deferred).

**3. Type/name consistency:** `CanvasStylesProvider`/`useCanvasStyles` (Task 1) consumed by `BlocksInput` (Task 2) and provided by `AdminApp` (Task 3). `CanvasFrame`'s `styles: string[]` matches `useCanvasStyles(): string[]`. The `AdminApp.canvasStyles?: string[]` prop flows to `CanvasStylesProvider`. Block tests query `iframe.contentDocument.body` consistently via the frame helper.

**Deferred (explicit, each a later slice):**

- **Per-block controls as admin chrome outside the iframe** — this slice keeps `BlockCanvas` (controls + blocks) whole inside the frame; the controls render unstyled-by-admin inside the iframe. Splitting the control rail out (Strelka's `BlockSortableItem` layout, §5.1 `4fr 1fr` grid) is the next canvas slice.
- **Auto-sizing the iframe to content height** (currently a fixed `28rem` with internal scroll).
- **Cross-iframe drag fidelity** — dnd pointer-drag across the iframe boundary is browser/manual; the up/down/remove/add controls work now.
- **Injecting the site's full `<head>`/shell** (not just stylesheet links) and font preconnects — `CanvasFrame` currently injects `<link rel="stylesheet">` per href.
- The earlier `@quoin/react` a11y follow-up (field `id`/label association).
