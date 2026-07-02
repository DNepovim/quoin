# Quoin Admin — Per-Block Options Sidebar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let editors edit a block's structured `options` (declared in its `block.config.ts`) from a sidebar next to the canvas — completing the visual editor's second half (inline content editing + structured options).

**Architecture:** Reuse the existing form machinery: a block's options are just fields stored at `body.<index>.options.<name>` (the same nested-path shape inline editing already writes to `body.<index>.fields.<name>`). Add a `BlockConfigProvider`/`useBlockConfigs` context so the app supplies each block's `BlockConfig` (which carries `options: Record<string, FieldDef>`), then render a `BlockOptionsSidebar` that lists the document's blocks (click to select) and renders a `Field` per option of the selected block. `BlocksInput` lays the canvas + sidebar in a `4fr 1fr` grid and holds the selection. Selecting a block by clicking it _inside_ the canvas is a nicer follow-up; this slice selects via the sidebar's block list (admin chrome, fully jsdom-testable). No `@quoin/react` or store changes.

**Tech Stack:** React 19, `@quoin/core` (`BlockConfig`, `defineBlockConfig`), `@quoin/react` (`BlockInstance`), the admin `Field`/input registry, Vitest 3 + jsdom + Testing Library 16, tsup, Tailwind v4, Vite (demo).

## Global Constraints

- **ESM-only**; `verbatimModuleSyntax` on — split `import type`/`export type` from value imports/exports exactly.
- **`noUncheckedIndexedAccess`** on — guard `blocks[selectedIndex]`, `configs[name]`.
- **React 19**: hooks unconditional & top-level. In jsdom tests use Testing Library `fireEvent`; the sidebar is admin chrome (outside the canvas iframe), so it's queried via `screen`, while canvas/blocks are queried inside `iframe.contentDocument` (existing `frame()` helper).
- **Reuse, don't rebuild:** option fields render through the existing `Field` (`{name, def, docKey}`), with `name = \`${blocksPath}.${index}.options.${optionName}\``. `Field`reads/writes`getValue`/`setValue`at that path;`setPath`/`getPath`already navigate array-index + nested segments (inline editing writes`body.<i>.fields.<x>` this way).
- **TDD**: failing test first, watch it fail, implement minimally, watch it pass, commit. Each task ends green (test + typecheck + lint).
- **Conventional Commits**; **Changesets** (one `@quoin/admin` minor; the demo app is private → no changeset).

---

## File Structure

New:

- `packages/admin/src/blocks/BlockConfigContext.tsx` — `BlockConfigProvider` + `useBlockConfigs()`.
- `packages/admin/src/blocks/BlockConfigContext.test.tsx`
- `packages/admin/src/blocks/BlockOptionsSidebar.tsx` — block list + selected block's option `Field`s.
- `packages/admin/src/blocks/BlockOptionsSidebar.test.tsx`

Modified:

- `packages/admin/src/form/inputs/BlocksInput.tsx` — selection state + `4fr 1fr` grid (canvas | sidebar) (Task 3).
- `packages/admin/src/form/inputs/BlocksInput.test.tsx` — sidebar selection + option-edit coverage (Task 3).
- `packages/admin/src/AdminApp.tsx` — add `blockConfigs?` prop + `BlockConfigProvider` (Task 4).
- `packages/admin/src/AdminApp.test.tsx` — options e2e (Task 4).
- `packages/admin/src/index.ts` — export the block-config + sidebar API (Task 5).
- `apps/demo/src/blocks/Hero.tsx`, `apps/demo/src/blocks/Feature.tsx`, `apps/demo/src/App.tsx` — options on the example blocks + `blockConfigs` (Task 6).

---

### Task 1: Block config context

**Files:**

- Create: `packages/admin/src/blocks/BlockConfigContext.tsx`
- Test: `packages/admin/src/blocks/BlockConfigContext.test.tsx`

**Interfaces:**

- Consumes: `BlockConfig` (type) from `@quoin/core`.
- Produces:
  - `interface BlockConfigProviderProps { configs?: Record<string, BlockConfig>; children: ReactNode }`
  - `function BlockConfigProvider(props): ReactNode` — provides `configs` (default `{}`).
  - `function useBlockConfigs(): Record<string, BlockConfig>` — the provided configs, or `{}` (no throw).

- [ ] **Step 1: Write the failing test**

```tsx
// packages/admin/src/blocks/BlockConfigContext.test.tsx
import type { BlockConfig } from '@quoin/core'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { BlockConfigProvider, useBlockConfigs } from './BlockConfigContext'

afterEach(cleanup)

const configs: Record<string, BlockConfig> = {
  hero: { name: 'hero', label: 'Hero', options: { align: { type: 'text' } } },
}

function Probe() {
  const c = useBlockConfigs()
  return <span data-testid="probe">{Object.keys(c).join(',')}</span>
}

describe('BlockConfigContext', () => {
  it('provides the configs', () => {
    render(
      <BlockConfigProvider configs={configs}>
        <Probe />
      </BlockConfigProvider>,
    )
    expect(screen.getByTestId('probe')).toHaveTextContent('hero')
  })

  it('defaults to empty with no provider', () => {
    render(<Probe />)
    expect(screen.getByTestId('probe')).toHaveTextContent('')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- BlockConfigContext`
Expected: FAIL — `Failed to resolve import './BlockConfigContext'`.

- [ ] **Step 3: Implement**

```tsx
// packages/admin/src/blocks/BlockConfigContext.tsx
import type { BlockConfig } from '@quoin/core'
import { createContext, useContext, type ReactNode } from 'react'

const EMPTY: Record<string, BlockConfig> = {}
const BlockConfigContext = createContext<Record<string, BlockConfig>>(EMPTY)

export interface BlockConfigProviderProps {
  configs?: Record<string, BlockConfig>
  children: ReactNode
}

export function BlockConfigProvider({
  configs = EMPTY,
  children,
}: BlockConfigProviderProps): ReactNode {
  return <BlockConfigContext.Provider value={configs}>{children}</BlockConfigContext.Provider>
}

export function useBlockConfigs(): Record<string, BlockConfig> {
  return useContext(BlockConfigContext)
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- BlockConfigContext`
Expected: PASS.

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/blocks/BlockConfigContext.tsx packages/admin/src/blocks/BlockConfigContext.test.tsx
git commit -m "feat(admin): add block config context"
```

---

### Task 2: `BlockOptionsSidebar`

**Files:**

- Create: `packages/admin/src/blocks/BlockOptionsSidebar.tsx`
- Test: `packages/admin/src/blocks/BlockOptionsSidebar.test.tsx`

**Interfaces:**

- Consumes: `BlockConfig` from `@quoin/core`; `BlockInstance` from `@quoin/react`; `Field` (`../form/Field`); `cn` (`../lib/cn`).
- Produces: `function BlockOptionsSidebar(props): ReactNode` where
  `BlockOptionsSidebarProps = { blocks: BlockInstance[]; configs: Record<string, BlockConfig>; docKey: string; blocksPath: string; selectedIndex: number | null; onSelect: (index: number) => void }`.
  Renders `<aside data-block-sidebar>` with a block-select list (each row `data-block-select={i}`, `aria-pressed`, calls `onSelect(i)`, labelled by `configs[block]?.label ?? block`), then: nothing-selected → a hint; selected block with options → a `Field` per option at `\`${blocksPath}.${index}.options.${name}\``; selected block with no options → a hint.

- [ ] **Step 1: Write the failing test**

```tsx
// packages/admin/src/blocks/BlockOptionsSidebar.test.tsx
import type { BlockConfig } from '@quoin/core'
import { createEditorStore } from '@quoin/react'
import type { BlockInstance } from '@quoin/react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdminStoreProvider } from '../store/AdminStoreContext'
import { BlockOptionsSidebar } from './BlockOptionsSidebar'

afterEach(cleanup)

const configs: Record<string, BlockConfig> = {
  hero: {
    name: 'hero',
    label: 'Hero',
    options: { align: { type: 'select', label: 'Align', options: ['left', 'center'] } },
  },
  plain: { name: 'plain', label: 'Plain' },
}

const blocks: BlockInstance[] = [
  { block: 'hero', id: 'a', options: { align: 'left' } },
  { block: 'plain', id: 'b' },
]

function setup(selectedIndex: number | null, onSelect = vi.fn()) {
  const store = createEditorStore()
  store.getState().open('home', {
    collection: 'home',
    data: { body: blocks },
    baseData: { body: blocks },
  })
  render(
    <AdminStoreProvider store={store}>
      <BlockOptionsSidebar
        blocks={blocks}
        configs={configs}
        docKey="home"
        blocksPath="body"
        selectedIndex={selectedIndex}
        onSelect={onSelect}
      />
    </AdminStoreProvider>,
  )
  return { store, onSelect }
}

describe('BlockOptionsSidebar', () => {
  it('lists blocks by their config label and selects on click', () => {
    const { onSelect } = setup(null)
    expect(screen.getByRole('button', { name: 'Hero' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Plain' }))
    expect(onSelect).toHaveBeenCalledWith(1)
  })

  it('prompts when nothing is selected', () => {
    setup(null)
    expect(screen.getByText(/select a block/i)).toBeInTheDocument()
  })

  it('renders the selected block’s option fields and edits write to the store', () => {
    const { store } = setup(0)
    const select = screen.getByLabelText('Align')
    expect(select).toHaveValue('left')
    fireEvent.change(select, { target: { value: 'center' } })
    expect(store.getState().getValue('home', 'body.0.options.align')).toBe('center')
  })

  it('notes when the selected block has no options', () => {
    setup(1)
    expect(screen.getByText(/no options/i)).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- BlockOptionsSidebar`
Expected: FAIL — `Failed to resolve import './BlockOptionsSidebar'`.

- [ ] **Step 3: Implement**

```tsx
// packages/admin/src/blocks/BlockOptionsSidebar.tsx
import type { BlockConfig } from '@quoin/core'
import type { BlockInstance } from '@quoin/react'
import type { ReactNode } from 'react'
import { Field } from '../form/Field'
import { cn } from '../lib/cn'

export interface BlockOptionsSidebarProps {
  blocks: BlockInstance[]
  configs: Record<string, BlockConfig>
  docKey: string
  blocksPath: string
  selectedIndex: number | null
  onSelect: (index: number) => void
}

export function BlockOptionsSidebar({
  blocks,
  configs,
  docKey,
  blocksPath,
  selectedIndex,
  onSelect,
}: BlockOptionsSidebarProps): ReactNode {
  const selected = selectedIndex === null ? undefined : blocks[selectedIndex]
  const options = selected ? configs[selected.block]?.options : undefined

  return (
    <aside data-block-sidebar className="border-border border-l pl-3 font-mono text-sm">
      <ul>
        {blocks.map((b, i) => (
          <li key={b.id}>
            <button
              type="button"
              data-block-select={i}
              aria-pressed={i === selectedIndex}
              className={cn(
                'border-border block w-full border-b px-2 py-1 text-left',
                i === selectedIndex && 'bg-muted',
              )}
              onClick={() => onSelect(i)}
            >
              {configs[b.block]?.label ?? b.block}
            </button>
          </li>
        ))}
      </ul>
      {selected === undefined || selectedIndex === null ? (
        <p className="text-muted mt-3">Select a block to edit its options.</p>
      ) : options && Object.keys(options).length > 0 ? (
        <div className="mt-3">
          {Object.entries(options).map(([name, def]) => (
            <Field
              key={name}
              name={`${blocksPath}.${selectedIndex}.options.${name}`}
              def={def}
              docKey={docKey}
            />
          ))}
        </div>
      ) : (
        <p className="text-muted mt-3">This block has no options.</p>
      )}
    </aside>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- BlockOptionsSidebar`
Expected: PASS (lists + selects; prompt when none; renders + edits option fields to `body.0.options.align`; no-options note).

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/blocks/BlockOptionsSidebar.tsx packages/admin/src/blocks/BlockOptionsSidebar.test.tsx
git commit -m "feat(admin): add block options sidebar"
```

---

### Task 3: Wire selection + sidebar into `BlocksInput`

**Files:**

- Modify: `packages/admin/src/form/inputs/BlocksInput.tsx`
- Modify: `packages/admin/src/form/inputs/BlocksInput.test.tsx`

**Interfaces:**

- Consumes: `BlockOptionsSidebar` (Task 2); `useBlockConfigs` (Task 1); `useState`.
- Produces: `BlocksInput` holds `selectedIndex` state, renders the canvas (`CanvasFrame` + `BlockCanvas`) and `BlockOptionsSidebar` side-by-side in a `4fr 1fr` grid; the palette stays below.

- [ ] **Step 1: Add sidebar coverage to `BlocksInput.test.tsx`**

Add a test (the canvas/frame helper + palette assertions from the iframe slice stay unchanged). The sidebar is admin chrome (outside the iframe), so query it via `screen`:

```tsx
it('edits a block option from the sidebar', async () => {
  const { store } = setup([{ block: 'hero', id: 'a', options: { align: 'left' } }])
  // select the block in the sidebar, then edit its option
  fireEvent.click(screen.getByRole('button', { name: 'hero' }))
  const select = screen.getByLabelText('Align')
  fireEvent.change(select, { target: { value: 'center' } })
  await waitFor(() =>
    expect(store.getState().getValue('home', 'body.0.options.align')).toBe('center'),
  )
})
```

This requires the `setup(...)` helper to render `BlocksInput` inside a `BlockConfigProvider` supplying a `hero` config with an `align` select option. Update the existing `setup` in this file to wrap in `BlockConfigProvider configs={{ hero: { name: 'hero', label: 'hero', options: { align: { type: 'select', label: 'Align', options: ['left','center'] } } } }}` (keep the existing `BlockRegistryProvider`/`AdminStoreProvider` wrappers). The block-select button is labelled `hero` (config label) — the existing registry uses `{ hero: Hero }`, so the config label `'hero'` matches. Ensure `store` is returned from `setup` (open `home` with `{ body: initial }`).

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- BlocksInput`
Expected: FAIL — no `Align` field / no sidebar block-select button (BlocksInput doesn't render the sidebar yet).

- [ ] **Step 3: Implement** — add selection + the grid layout to `BlocksInput.tsx`:

```tsx
import { BlockCanvas, CanvasFrame, useBlockList } from '@quoin/react'
import type { BlockInstance } from '@quoin/react'
import { useState, type ReactNode } from 'react'
import { useBlockConfigs } from '../../blocks/BlockConfigContext'
import { BlockOptionsSidebar } from '../../blocks/BlockOptionsSidebar'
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
  const configs = useBlockConfigs()
  const styles = useCanvasStyles()
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const key = docKey ?? ''
  const path = def.name
  const { blocks, insert } = useBlockList(store, key, path)
  const names = Object.keys(registry)
  const first = names[0]

  return (
    <div data-blocks-input={def.name}>
      <div style={{ display: 'grid', gridTemplateColumns: '4fr 1fr', gap: '1rem' }}>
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
        <BlockOptionsSidebar
          blocks={blocks}
          configs={configs}
          docKey={key}
          blocksPath={path}
          selectedIndex={selectedIndex}
          onSelect={setSelectedIndex}
        />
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

Run: `pnpm --filter @quoin/admin test -- BlocksInput`
Expected: PASS (existing canvas/palette/remove tests still green; the new sidebar option-edit test passes).

- [ ] **Step 5: Full suite, typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: all pass.

```bash
git add packages/admin/src/form/inputs/BlocksInput.tsx packages/admin/src/form/inputs/BlocksInput.test.tsx
git commit -m "feat(admin): show a block options sidebar beside the canvas"
```

---

### Task 4: Wire `blockConfigs` into `AdminApp`

**Files:**

- Modify: `packages/admin/src/AdminApp.tsx`
- Modify: `packages/admin/src/AdminApp.test.tsx`

**Interfaces:**

- Consumes: `BlockConfigProvider` (Task 1); `BlockConfig` from `@quoin/core`.
- Produces: `AdminApp` gains an optional `blockConfigs?: Record<string, BlockConfig>` prop and wraps its tree in `<BlockConfigProvider configs={blockConfigs}>` (alongside the other block providers).

- [ ] **Step 1: Add an options e2e to `AdminApp.test.tsx`**

Reuse the blocks e2e shape (Hero stub + a single `home` blocks collection + adapter seeded with a hero block that has `options`), passing `blockConfigs`, then select the block in the sidebar (`screen`) and assert its option field renders:

```tsx
it('edits a block option through the app sidebar', async () => {
  const blocksConfig = defineConfig({
    collections: {
      home: { type: 'single', label: 'Home', fields: { body: { type: 'blocks', label: 'Body' } } },
    },
  })
  const adapter = createMemoryAdapter({
    'content/home.json': JSON.stringify({
      body: [{ block: 'hero', id: 'a', options: { align: 'left' } }],
    }),
  })
  render(
    <AdminApp
      config={blocksConfig}
      adapter={adapter}
      blocks={{ hero: Hero }}
      blockConfigs={{
        hero: {
          name: 'hero',
          label: 'Hero',
          options: { align: { type: 'select', label: 'Align', options: ['left', 'center'] } },
        },
      }}
    />,
  )
  fireEvent.click(within(screen.getByRole('navigation')).getByText('Home'))
  fireEvent.click(await screen.findByRole('button', { name: 'Hero' }))
  expect(screen.getByLabelText('Align')).toHaveValue('left')
})
```

(Reuse the file's existing `Hero` stub, `createMemoryAdapter`, `defineConfig`, `within` imports.)

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- AdminApp`
Expected: FAIL — `AdminApp` has no `blockConfigs` prop, so `useBlockConfigs()` returns `{}`, the sidebar shows no config label / no options → the `Hero`-labelled button and `Align` field are absent.

- [ ] **Step 3: Implement** — add the import, prop, and provider (nest with the other block providers):

```tsx
import type { Adapter, BlockConfig, QuoinConfig } from '@quoin/core'
```

Wait — `BlockConfig` IS exported from `@quoin/core`, so this single import is correct (unlike `BlockRegistry`, which is `@quoin/react`). Add to the existing core import.

```tsx
import { BlockConfigProvider } from './blocks/BlockConfigContext'
```

```tsx
export interface AdminAppProps {
  config: QuoinConfig
  adapter: Adapter
  blocks?: BlockRegistry
  blockConfigs?: Record<string, BlockConfig>
  canvasStyles?: string[]
}

export function AdminApp({ config, adapter, blocks, blockConfigs, canvasStyles }: AdminAppProps) {
  // ...items setup unchanged...
  return (
    <BlockRegistryProvider registry={blocks}>
      <BlockConfigProvider configs={blockConfigs}>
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
      </BlockConfigProvider>
    </BlockRegistryProvider>
  )
}
```

- [ ] **Step 4: Run the affected tests to verify they pass**

Run: `pnpm --filter @quoin/admin test -- AdminApp`
Expected: PASS (existing tests + the new options e2e; the blocks/styles e2es still green).

- [ ] **Step 5: Full suite, typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: all pass.

```bash
git add packages/admin/src/AdminApp.tsx packages/admin/src/AdminApp.test.tsx
git commit -m "feat(admin): accept blockConfigs for the options sidebar"
```

---

### Task 5: Barrel + full verification + changeset

**Files:**

- Modify: `packages/admin/src/index.ts`

**Interfaces:**

- Produces: public exports for the block-config context + the options sidebar.

- [ ] **Step 1: Append to `packages/admin/src/index.ts`** (keep existing exports)

```ts
export { BlockConfigProvider, useBlockConfigs } from './blocks/BlockConfigContext'
export type { BlockConfigProviderProps } from './blocks/BlockConfigContext'
export { BlockOptionsSidebar } from './blocks/BlockOptionsSidebar'
export type { BlockOptionsSidebarProps } from './blocks/BlockOptionsSidebar'
```

- [ ] **Step 2: Run the full package gate**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin build && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: all pass; `dist/index.js` + `dist/index.d.ts` + `dist/admin.css` produced.

- [ ] **Step 3: Run the workspace check**

Run: `pnpm check`
Expected: PASS. Then `pnpm install --frozen-lockfile` exit 0 (no dep changes). If Knip flags a new export as unused, confirm it's re-exported from `index.ts`.

- [ ] **Step 4: Add a changeset and commit**

```bash
# .changeset/quoin-admin-block-options-sidebar.md → '"@quoin/admin": minor'
# body: "admin: a block options sidebar next to the canvas lets editors edit a block's options (from its block.config.ts) via the standard field inputs; adds a BlockConfigProvider and an AdminApp `blockConfigs` prop"
git add packages/admin/src/index.ts .changeset
git commit -m "feat(admin): expose the block options sidebar API"
```

---

### Task 6: Demo showcase — options on the example blocks

**Files:**

- Modify: `apps/demo/src/blocks/Hero.tsx`
- Modify: `apps/demo/src/blocks/Feature.tsx`
- Modify: `apps/demo/src/App.tsx`

**Interfaces:**

- Consumes: `AdminApp`'s `blockConfigs` prop (Task 4); `defineBlockConfig` from `@quoin/core`.
- Produces: the demo's Hero/Feature blocks declare options (via `block.config.ts`-style configs) and read them; the demo passes `blockConfigs` so the sidebar shows them.

- [ ] **Step 1: Give the example blocks options**

`apps/demo/src/blocks/Hero.tsx` — read an `align` option to set text alignment:

```tsx
import { useField } from '@quoin/react'
import type { BlockProps } from '@quoin/react'

export function Hero({ options }: BlockProps) {
  const headline = useField({ name: 'headline', type: 'text' })
  const subtitle = useField({ name: 'subtitle', type: 'text' })
  const align = typeof options.align === 'string' ? options.align : 'center'
  return (
    <section
      style={{
        background: '#eef2ec',
        borderRadius: 8,
        padding: '3rem 1.5rem',
        textAlign: align as 'left' | 'center' | 'right',
      }}
    >
      <h1
        ref={headline.ref}
        data-quoin-field={headline['data-quoin-field']}
        style={{ margin: 0, fontSize: '2.5rem' }}
      >
        {headline.children}
      </h1>
      <p
        ref={subtitle.ref}
        data-quoin-field={subtitle['data-quoin-field']}
        style={{ marginTop: '0.75rem', fontSize: '1.25rem', color: '#556' }}
      >
        {subtitle.children}
      </p>
    </section>
  )
}
```

`apps/demo/src/blocks/Feature.tsx` — read an `emphasis` option (border accent):

```tsx
import { useField } from '@quoin/react'
import type { BlockProps } from '@quoin/react'

export function Feature({ options }: BlockProps) {
  const title = useField({ name: 'title', type: 'text' })
  const description = useField({ name: 'description', type: 'text' })
  const emphasis = options.emphasis === true
  return (
    <section
      style={{
        border: `${emphasis ? 3 : 1}px solid ${emphasis ? '#93b685' : '#dde'}`,
        borderRadius: 8,
        padding: '1.5rem',
      }}
    >
      <h2
        ref={title.ref}
        data-quoin-field={title['data-quoin-field']}
        style={{ margin: 0, fontSize: '1.5rem' }}
      >
        {title.children}
      </h2>
      <p
        ref={description.ref}
        data-quoin-field={description['data-quoin-field']}
        style={{ marginTop: '0.5rem', color: '#556' }}
      >
        {description.children}
      </p>
    </section>
  )
}
```

- [ ] **Step 2: Declare the block configs + pass `blockConfigs` in `App.tsx`**

Add, in `apps/demo/src/App.tsx`:

```tsx
import { defineBlockConfig } from '@quoin/core'
import type { BlockConfig } from '@quoin/core'

const blockConfigs: Record<string, BlockConfig> = {
  hero: defineBlockConfig({
    name: 'hero',
    label: 'Hero',
    options: {
      align: {
        type: 'select',
        label: 'Alignment',
        options: ['left', 'center', 'right'],
        default: 'center',
      },
    },
  }),
  feature: defineBlockConfig({
    name: 'feature',
    label: 'Feature',
    options: { emphasis: { type: 'boolean', label: 'Emphasized' } },
  }),
}
```

and update the render:

```tsx
export function App() {
  return (
    <AdminApp
      config={config}
      adapter={adapter}
      blocks={registry}
      blockConfigs={blockConfigs}
      canvasStyles={['/site.css']}
    />
  )
}
```

- [ ] **Step 3: Verify the demo builds**

Run: `pnpm --filter @quoin/admin build && pnpm --filter @quoin/demo build && pnpm --filter @quoin/demo typecheck`
Expected: all succeed.

- [ ] **Step 4: Commit**

```bash
git add apps/demo/src/blocks/Hero.tsx apps/demo/src/blocks/Feature.tsx apps/demo/src/App.tsx
git commit -m "feat(demo): give the example blocks editable options"
```

Then note in the handoff: selecting a block in the sidebar shows its options (Hero → Alignment, Feature → Emphasized); changing them re-renders the block in the canvas and stages a pending change.

---

## Self-Review

**1. Spec coverage (§4.2 / §5.1 / §6.1):**

- A block's static `options` (from `block.config.ts`) are editable in the admin → `BlockOptionsSidebar` renders a `Field` per option (Tasks 2, 3). ✓
- The "field sidebar" surface next to the canvas (§5.1 `4fr 1fr` preview | sidebar) → the grid layout in `BlocksInput` (Task 3). ✓
- Options reuse the shared input registry / `Field` (§6.1 one input system everywhere) — no new input machinery; option values persist at `body.<i>.options.<name>` and Publish like any field. ✓
- The app supplies block configs (the `block.config.ts` model) via `AdminApp.blockConfigs` + `BlockConfigProvider` (Tasks 1, 4), demonstrated in the demo (Task 6). ✓

**2. Placeholder scan:** No TBD/TODO. The empty/no-selection/no-options states are real, tested UI.

**3. Type/name consistency:** `BlockConfigProvider`/`useBlockConfigs` (Task 1) consumed by `BlocksInput` (Task 3) and provided by `AdminApp` (Task 4). `BlockOptionsSidebarProps` (Task 2) matches the props `BlocksInput` passes. Option `Field` path `${blocksPath}.${index}.options.${name}` uses the same `getValue`/`setValue` nesting inline editing already uses for `.fields.`. `AdminApp.blockConfigs?: Record<string, BlockConfig>` (`BlockConfig` from `@quoin/core`) flows to `BlockConfigProvider`.

**Deferred (explicit, each a later slice):**

- **Select a block by clicking it in the canvas** (in-iframe selection + highlight) — this slice selects via the sidebar's block list; canvas-click selection is a `@quoin/react` canvas enhancement.
- **Relocating the per-block ↑↓+✕ controls out of the iframe** into the admin rail (still inside the iframe from the previous slice).
- **Auto-sizing the iframe height**; a categorized add-block palette; nested/`group`/`list` option types beyond what `Field` already supports.
- Remaining top-level field types (media/reference/link/color), list create/delete/duplicate, and the GitHub adapter + server + auth.
