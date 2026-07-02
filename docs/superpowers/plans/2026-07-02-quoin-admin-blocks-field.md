# Quoin Admin — Blocks Field (Visual Editor) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `blocks` collection fields editable in the document form by wiring `@quoin/react`'s existing block canvas in as a built-in input — the visual editor as one field type — replacing the "unsupported field type" placeholder.

**Architecture:** `@quoin/react` already ships the whole store-bound canvas: `BlockCanvas` reads/writes a blocks array at `docKey.blocksPath`, renders each instance through a `BlockRegistry` inside an edit-mode `QuoinFieldProvider` (so blocks' inline `useField` editing works), and provides reorder/add-below/remove controls + dnd. This slice adds a thin `BlocksInput` built-in that renders `BlockCanvas` plus an "add block" palette (to bootstrap an empty field, since per-block "+" only exists once there are blocks). Two new seams: a `BlockRegistryProvider`/`useBlockRegistry` context (block components are React, provided by the app like the adapter) and an optional `docKey` on `BuiltinInputProps` (the canvas needs it; `Field` already knows it). The iframe canvas host (`CanvasFrame`, isomorphic site styles) and the per-block options sidebar are deferred.

**Tech Stack:** React 19, `@quoin/react` (`BlockCanvas`, `useBlockList`, `BlockRegistry`/`BlockInstance`/`BlockProps`), `@quoin/core` (field types), dnd-kit (transitive via `@quoin/react`), Vitest 3 + jsdom + Testing Library 16, tsup, Tailwind v4.

## Global Constraints

- **ESM-only**; `verbatimModuleSyntax` on — split `import type`/`export type` from value imports/exports exactly.
- **`noUncheckedIndexedAccess`** on — guard `names[0]` and any array/record index.
- **React 19**: hooks unconditional & top-level (call `useEditorStore`/`useBlockRegistry`/`useBlockList` before any early return). In jsdom tests use Testing Library `fireEvent`; block-control assertions read the **store** directly after a click (the canvas writes synchronously).
- **dnd-kit in jsdom** renders fine (mirror `packages/react/src/canvas/BlockCanvas.test.tsx`); real drag is browser/manual — test the up/down/remove/add controls + palette, not pointer drag. Block components in tests are simple stubs (no Tiptap).
- **TDD**: failing test first, watch it fail, implement minimally, watch it pass, commit. Each task ends green (test + typecheck + lint).
- **Conventional Commits**; **Changesets** (one `@quoin/admin` minor).
- A block instance is `{ block: string; id: string; fields?: Record<string,unknown>; options?: Record<string,unknown> }` (matches `@quoin/core`'s `blocks` schema and `@quoin/react`'s `BlockInstance`). The blocks array is stored as the field value — the store/validate/serialize/publish already handle arrays; **no store/serialize/publish changes**.

---

## File Structure

New:

- `packages/admin/src/blocks/BlockRegistryContext.tsx` — `BlockRegistryProvider` + `useBlockRegistry()`.
- `packages/admin/src/blocks/BlockRegistryContext.test.tsx`
- `packages/admin/src/form/inputs/BlocksInput.tsx` — the built-in blocks input (canvas + palette).
- `packages/admin/src/form/inputs/BlocksInput.test.tsx`
- `packages/admin/src/form/Field.blocks.test.tsx` — Field-level integration test.

Modified:

- `packages/admin/src/form/inputs/builtins.tsx` — add optional `docKey` to `BuiltinInputProps`; register `blocks: BlocksInput` (Tasks 2, 3).
- `packages/admin/src/form/Field.tsx` — pass `docKey={docKey}` to the resolved built-in (Task 3).
- `packages/admin/src/form/inputs/builtins.test.tsx` — add `blocks` to the registered-types assertion (Task 3).
- `packages/admin/src/form/resolveInput.test.ts` — `blocks` now resolves to the built-in; retarget the "unsupported" case to `image` (Task 3).
- `packages/admin/src/form/Field.test.tsx` — retarget the unsupported-placeholder test from `blocks` to `image` (Task 3).
- `packages/admin/src/AdminApp.tsx` — add `blocks?` prop + `BlockRegistryProvider` (Task 4).
- `packages/admin/src/AdminApp.test.tsx` — blocks end-to-end (Task 4).
- `packages/admin/src/index.ts` — export the blocks API (Task 5).

---

### Task 1: Block registry context

**Files:**

- Create: `packages/admin/src/blocks/BlockRegistryContext.tsx`
- Test: `packages/admin/src/blocks/BlockRegistryContext.test.tsx`

**Interfaces:**

- Consumes: `BlockRegistry` (type) from `@quoin/react`.
- Produces:
  - `interface BlockRegistryProviderProps { registry?: BlockRegistry; children: ReactNode }`
  - `function BlockRegistryProvider(props): ReactNode` — provides `registry` (default `{}`).
  - `function useBlockRegistry(): BlockRegistry` — returns the provided registry, or `{}` when no provider (no throw — a blocks field with no registered blocks degrades to "unknown block" + empty palette).

- [ ] **Step 1: Write the failing test**

```tsx
// packages/admin/src/blocks/BlockRegistryContext.test.tsx
import type { BlockProps, BlockRegistry } from '@quoin/react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { BlockRegistryProvider, useBlockRegistry } from './BlockRegistryContext'

afterEach(cleanup)

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function Hero(_: BlockProps) {
  return <div>hero</div>
}
const registry: BlockRegistry = { hero: Hero }

function Probe() {
  const r = useBlockRegistry()
  return <span data-testid="probe">{Object.keys(r).join(',')}</span>
}

describe('BlockRegistryContext', () => {
  it('provides the registry', () => {
    render(
      <BlockRegistryProvider registry={registry}>
        <Probe />
      </BlockRegistryProvider>,
    )
    expect(screen.getByTestId('probe')).toHaveTextContent('hero')
  })

  it('defaults to an empty registry with no provider', () => {
    render(<Probe />)
    expect(screen.getByTestId('probe')).toHaveTextContent('')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- BlockRegistryContext`
Expected: FAIL — `Failed to resolve import './BlockRegistryContext'`.

- [ ] **Step 3: Implement**

```tsx
// packages/admin/src/blocks/BlockRegistryContext.tsx
import type { BlockRegistry } from '@quoin/react'
import { createContext, useContext, type ReactNode } from 'react'

const BlockRegistryContext = createContext<BlockRegistry>({})

export interface BlockRegistryProviderProps {
  registry?: BlockRegistry
  children: ReactNode
}

export function BlockRegistryProvider({
  registry = {},
  children,
}: BlockRegistryProviderProps): ReactNode {
  return <BlockRegistryContext.Provider value={registry}>{children}</BlockRegistryContext.Provider>
}

export function useBlockRegistry(): BlockRegistry {
  return useContext(BlockRegistryContext)
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- BlockRegistryContext`
Expected: PASS.

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/blocks/BlockRegistryContext.tsx packages/admin/src/blocks/BlockRegistryContext.test.tsx
git commit -m "feat(admin): add block registry context"
```

---

### Task 2: `BlocksInput` (canvas + palette)

**Files:**

- Modify: `packages/admin/src/form/inputs/builtins.tsx` (add optional `docKey` to `BuiltinInputProps` only)
- Create: `packages/admin/src/form/inputs/BlocksInput.tsx`
- Test: `packages/admin/src/form/inputs/BlocksInput.test.tsx`

**Interfaces:**

- Consumes: `BlockCanvas`, `useBlockList`, `BlockInstance` from `@quoin/react`; `useEditorStore` (`../../store/AdminStoreContext`); `useBlockRegistry` (`../../blocks/BlockRegistryContext`); `BuiltinInputProps` (`./builtins`).
- Produces:
  - `BuiltinInputProps` gains `docKey?: string` (optional; `Field` will pass it in Task 3 — other built-ins ignore it, so their existing tests keep compiling).
  - `function BlocksInput(props: BuiltinInputProps): ReactNode` — renders `<BlockCanvas store docKey mode="edit" registry blocksPath={def.name} makeDefaultBlock=… />` plus a `data-block-palette` of `Add <name>` buttons (one per registered block) that append a new instance.

- [ ] **Step 1: Add `docKey` to `BuiltinInputProps`**

In `packages/admin/src/form/inputs/builtins.tsx`, add the optional field to the interface (leave every input component and the map unchanged):

```tsx
export interface BuiltinInputProps {
  value: unknown
  onChange: (value: unknown) => void
  def: FieldInput
  error?: string
  docKey?: string
}
```

- [ ] **Step 2: Write the failing test**

```tsx
// packages/admin/src/form/inputs/BlocksInput.test.tsx
import { createEditorStore } from '@quoin/react'
import type { BlockInstance, BlockProps, FieldInput } from '@quoin/react'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { BlockRegistryProvider } from '../../blocks/BlockRegistryContext'
import { AdminStoreProvider } from '../../store/AdminStoreContext'
import { BlocksInput } from './BlocksInput'

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function Hero(_: BlockProps) {
  return <div data-testid="hero-block">hero</div>
}
const registry = { hero: Hero }
const def: FieldInput = { name: 'body', type: 'blocks', label: 'Body' }

function setup(initial: BlockInstance[] = []) {
  const store = createEditorStore()
  store
    .getState()
    .open('home', { collection: 'home', data: { body: initial }, baseData: { body: initial } })
  render(
    <AdminStoreProvider store={store}>
      <BlockRegistryProvider registry={registry}>
        <BlocksInput value={initial} onChange={() => {}} def={def} docKey="home" />
      </BlockRegistryProvider>
    </AdminStoreProvider>,
  )
  const names = () =>
    (store.getState().getValue('home', 'body') as BlockInstance[]).map((b) => b.block)
  return { store, names }
}

afterEach(cleanup)

describe('BlocksInput', () => {
  it('renders each block instance via the registry', () => {
    setup([{ block: 'hero', id: 'a' }])
    expect(screen.getByTestId('hero-block')).toBeInTheDocument()
  })

  it('adds a block from the palette (bootstraps an empty field)', () => {
    const { names } = setup([])
    fireEvent.click(screen.getByRole('button', { name: /add hero/i }))
    expect(names()).toEqual(['hero'])
  })

  it('removes a block via its controls', () => {
    const { names } = setup([
      { block: 'hero', id: 'a' },
      { block: 'hero', id: 'b' },
    ])
    fireEvent.click(within(screen.getByTestId('block-a')).getByRole('button', { name: /remove/i }))
    expect(names()).toHaveLength(1)
  })
})
```

- [ ] **Step 3: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- BlocksInput`
Expected: FAIL — `Failed to resolve import './BlocksInput'`.

- [ ] **Step 4: Implement**

```tsx
// packages/admin/src/form/inputs/BlocksInput.tsx
import { BlockCanvas, useBlockList } from '@quoin/react'
import type { BlockInstance } from '@quoin/react'
import type { ReactNode } from 'react'
import { useBlockRegistry } from '../../blocks/BlockRegistryContext'
import { useEditorStore } from '../../store/AdminStoreContext'
import type { BuiltinInputProps } from './builtins'

function newInstance(block: string): BlockInstance {
  return { block, id: crypto.randomUUID(), fields: {}, options: {} }
}

export function BlocksInput({ def, docKey }: BuiltinInputProps): ReactNode {
  const store = useEditorStore()
  const registry = useBlockRegistry()
  const key = docKey ?? ''
  const path = def.name
  const { blocks, insert } = useBlockList(store, key, path)
  const names = Object.keys(registry)
  const first = names[0]

  return (
    <div data-blocks-input={def.name}>
      <BlockCanvas
        store={store}
        docKey={key}
        mode="edit"
        registry={registry}
        blocksPath={path}
        makeDefaultBlock={first ? () => newInstance(first) : undefined}
      />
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

- [ ] **Step 5: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- BlocksInput`
Expected: PASS (renders via registry; palette bootstraps an empty field; per-block remove works).

- [ ] **Step 6: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/form/inputs/builtins.tsx packages/admin/src/form/inputs/BlocksInput.tsx packages/admin/src/form/inputs/BlocksInput.test.tsx
git commit -m "feat(admin): add BlocksInput wrapping the block canvas"
```

---

### Task 3: Register `blocks` + pass `docKey` + prove the wired path

**Files:**

- Modify: `packages/admin/src/form/inputs/builtins.tsx`
- Modify: `packages/admin/src/form/Field.tsx`
- Modify: `packages/admin/src/form/inputs/builtins.test.tsx`
- Modify: `packages/admin/src/form/resolveInput.test.ts`
- Modify: `packages/admin/src/form/Field.test.tsx`
- Create: `packages/admin/src/form/Field.blocks.test.tsx`

**Interfaces:**

- Consumes: `BlocksInput` (Task 2); `BUILTIN_INPUTS`; `Field`.
- Produces: `BUILTIN_INPUTS.blocks === BlocksInput`; `Field` passes `docKey` to the resolved built-in, so a `blocks` field renders the canvas end-to-end.

- [ ] **Step 1: Update the tests / retarget the unsupported case**

`blocks` was the "unsupported" example in two tests; it now resolves to a built-in, so retarget those to `image` (still unsupported), and add the new coverage.

(a) `builtins.test.tsx` — registered-types assertion now includes `blocks`:

```tsx
expect(Object.keys(BUILTIN_INPUTS).sort()).toEqual(
  ['blocks', 'boolean', 'date', 'number', 'richtext', 'select', 'text', 'textarea'].sort(),
)
```

(b) `resolveInput.test.ts` — change the unsupported assertion from `blocks` to `image`, and add a `blocks → builtin` assertion. Import `BlocksInput`:

```ts
import { BlocksInput } from './inputs/BlocksInput'
```

```ts
it('returns undefined for a not-yet-supported built-in type', () => {
  expect(resolveInput({ type: 'image' } as FieldDef)).toBeUndefined()
})

it('resolves blocks to the built-in canvas input', () => {
  const result = resolveInput({ type: 'blocks' } as FieldDef)
  expect(result).toEqual({ kind: 'builtin', component: BlocksInput })
})
```

(c) `Field.test.tsx` — the "unsupported placeholder" test currently uses `{ type: 'blocks' }`; change it to `{ type: 'image' }` (so it stays unsupported and doesn't try to render the canvas):

```tsx
it('renders an unsupported placeholder for types with no input', () => {
  setup({ type: 'image', label: 'Photo' } as FieldDef, 'photo')
  expect(screen.getByText(/unsupported/i)).toBeInTheDocument()
})
```

(d) Create `packages/admin/src/form/Field.blocks.test.tsx` — proves `Field` resolves a blocks field to the canvas AND passes `docKey` (the block only renders if `docKey` reached `BlocksInput`):

```tsx
// packages/admin/src/form/Field.blocks.test.tsx
import type { BlockProps, FieldDef } from '@quoin/core'
import { createEditorStore } from '@quoin/react'
import type { BlockInstance } from '@quoin/react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { BlockRegistryProvider } from '../blocks/BlockRegistryContext'
import { AdminStoreProvider } from '../store/AdminStoreContext'
import { Field } from './Field'

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function Hero(_: BlockProps) {
  return <div data-testid="hero-block">hero</div>
}

afterEach(cleanup)

describe('Field (blocks)', () => {
  it('renders the block canvas for a blocks field with the docKey wired through', () => {
    const body: BlockInstance[] = [{ block: 'hero', id: 'a' }]
    const store = createEditorStore()
    store.getState().open('home', { collection: 'home', data: { body }, baseData: { body } })

    render(
      <AdminStoreProvider store={store}>
        <BlockRegistryProvider registry={{ hero: Hero }}>
          <Field name="body" def={{ type: 'blocks', label: 'Body' } as FieldDef} docKey="home" />
        </BlockRegistryProvider>
      </AdminStoreProvider>,
    )

    expect(screen.getByTestId('hero-block')).toBeInTheDocument()
  })
})
```

Note: `BlockProps` is imported from `@quoin/core`? No — `BlockProps` is a `@quoin/react` type. Import it from `@quoin/react` (keep `FieldDef` from `@quoin/core`):

```tsx
import type { FieldDef } from '@quoin/core'
import type { BlockInstance, BlockProps } from '@quoin/react'
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm --filter @quoin/admin test -- builtins resolveInput Field.test Field.blocks`
Expected: FAIL — `builtins` key-set lacks `blocks`; `resolveInput` blocks case returns `undefined`; `Field.blocks` finds "Unsupported field type" (blocks not registered) OR the block doesn't render because `Field` doesn't pass `docKey` yet.

- [ ] **Step 3: Register the input + pass `docKey`**

(a) In `packages/admin/src/form/inputs/builtins.tsx`, add the import and the map entry:

```tsx
import { BlocksInput } from './BlocksInput'
```

```tsx
export const BUILTIN_INPUTS: Record<string, BuiltinInputComponent> = {
  text: TextInput,
  textarea: TextareaInput,
  number: NumberInput,
  boolean: BooleanInput,
  select: SelectInput,
  date: DateInput,
  richtext: RichTextInput,
  blocks: BlocksInput,
}
```

(b) In `packages/admin/src/form/Field.tsx`, pass `docKey` to the resolved built-in. Change the builtin render branch from:

```tsx
      {resolved?.kind === 'builtin' ? (
        <resolved.component value={value} onChange={onChange} def={fieldInput} error={error} />
      ) : resolved?.kind === 'custom' && resolved.input ? (
```

to:

```tsx
      {resolved?.kind === 'builtin' ? (
        <resolved.component
          value={value}
          onChange={onChange}
          def={fieldInput}
          error={error}
          docKey={docKey}
        />
      ) : resolved?.kind === 'custom' && resolved.input ? (
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm --filter @quoin/admin test -- builtins resolveInput Field.test Field.blocks`
Expected: PASS (registered-types includes `blocks`; `blocks` resolves to the built-in; `image` is the unsupported case; `Field` renders the canvas with `docKey` wired through so the `hero` block appears).

- [ ] **Step 5: Full suite, typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: all pass.

```bash
git add packages/admin/src/form/inputs/builtins.tsx packages/admin/src/form/Field.tsx packages/admin/src/form/inputs/builtins.test.tsx packages/admin/src/form/resolveInput.test.ts packages/admin/src/form/Field.test.tsx packages/admin/src/form/Field.blocks.test.tsx
git commit -m "feat(admin): render blocks fields with the visual canvas"
```

---

### Task 4: Wire the registry into `AdminApp`

**Files:**

- Modify: `packages/admin/src/AdminApp.tsx`
- Modify: `packages/admin/src/AdminApp.test.tsx`

**Interfaces:**

- Consumes: `BlockRegistryProvider` (Task 1); `BlockRegistry` (type) from `@quoin/react`.
- Produces: `AdminApp` gains an optional `blocks?: BlockRegistry` prop and wraps its tree in `<BlockRegistryProvider registry={blocks}>`, so blocks fields anywhere in the admin render with the app's registered blocks.

- [ ] **Step 1: Add the end-to-end test to `AdminApp.test.tsx`**

Add a self-contained test (its own config + registry + adapter) — do not disturb the shared `config`/`renderApp`:

```tsx
it('renders a blocks field with the provided registry', async () => {
  const blocksConfig = defineConfig({
    collections: {
      home: { type: 'single', label: 'Home', fields: { body: { type: 'blocks', label: 'Body' } } },
    },
  })
  const adapter = createMemoryAdapter({
    'content/home.json': JSON.stringify({ body: [{ block: 'hero', id: 'a' }] }),
  })
  render(<AdminApp config={blocksConfig} adapter={adapter} blocks={{ hero: Hero }} />)
  fireEvent.click(within(screen.getByRole('navigation')).getByText('Home'))
  expect(await screen.findByTestId('hero-block')).toBeInTheDocument()
})
```

Add the imports/stub this test needs at the top of the file (alongside the existing imports):

```tsx
import { createMemoryAdapter, defineConfig } from '@quoin/core'
import type { BlockProps } from '@quoin/react'

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function Hero(_: BlockProps) {
  return <div data-testid="hero-block">hero</div>
}
```

(If `createMemoryAdapter` is already imported in the file, don't duplicate it — just add `defineConfig` and the `BlockProps`/`Hero` stub.)

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- AdminApp`
Expected: FAIL — `hero-block` not found: `AdminApp` doesn't accept `blocks` / doesn't provide a registry yet, so `BlocksInput`'s `useBlockRegistry()` returns `{}` → the block renders as "Unknown block".

- [ ] **Step 3: Implement**

In `packages/admin/src/AdminApp.tsx`, add the import, the prop, and the provider wrapper:

```tsx
import type { Adapter, BlockRegistry, QuoinConfig } from '@quoin/core'
```

Wait — `BlockRegistry` is a `@quoin/react` type, not `@quoin/core`. Keep the core import as-is and add a separate import:

```tsx
import type { Adapter, QuoinConfig } from '@quoin/core'
import type { BlockRegistry } from '@quoin/react'
import { BlockRegistryProvider } from './blocks/BlockRegistryContext'
```

Extend the props and wrap the tree (outermost, around `AdapterProvider`):

```tsx
export interface AdminAppProps {
  config: QuoinConfig
  adapter: Adapter
  blocks?: BlockRegistry
}

export function AdminApp({ config, adapter, blocks }: AdminAppProps) {
  const router = useAdminRouter()
  const items: SidebarItem[] = buildAdminNav(config).map((nav) => ({
    id: nav.id,
    label: nav.label,
    onSelect: () => router.openCollection(nav.id),
  }))

  return (
    <BlockRegistryProvider registry={blocks}>
      <AdapterProvider adapter={adapter}>
        <AdminStoreProvider>
          <AppShell items={items}>
            <PublishBar config={config} />
            <ViewRouter config={config} route={router.route} onOpenItem={router.openItem} />
          </AppShell>
        </AdminStoreProvider>
      </AdapterProvider>
    </BlockRegistryProvider>
  )
}
```

- [ ] **Step 4: Run the affected tests to verify they pass**

Run: `pnpm --filter @quoin/admin test -- AdminApp`
Expected: PASS (existing AdminApp tests unchanged — they pass no `blocks`, which defaults to `{}` — plus the new blocks e2e renders the `hero` block).

- [ ] **Step 5: Full suite, typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: all pass.

```bash
git add packages/admin/src/AdminApp.tsx packages/admin/src/AdminApp.test.tsx
git commit -m "feat(admin): accept a block registry in AdminApp"
```

---

### Task 5: Barrel + full verification + changeset

**Files:**

- Modify: `packages/admin/src/index.ts`

**Interfaces:**

- Produces: public exports for the blocks layer.

- [ ] **Step 1: Append to `packages/admin/src/index.ts`** (keep existing exports)

```ts
// Blocks (visual editor field)
export { BlockRegistryProvider, useBlockRegistry } from './blocks/BlockRegistryContext'
export type { BlockRegistryProviderProps } from './blocks/BlockRegistryContext'
export { BlocksInput } from './form/inputs/BlocksInput'
```

- [ ] **Step 2: Run the full package gate**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin build && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: all pass; `dist/index.js` + `dist/index.d.ts` + `dist/admin.css` produced. (If admin tests fail to resolve `@quoin/react` canvas exports, run `pnpm --filter @quoin/react build` first — admin consumes `@quoin/react`'s dist.)

- [ ] **Step 3: Run the workspace check (incl. frozen-lockfile sanity)**

Run: `pnpm check`
Expected: PASS across the workspace. Then run `pnpm install --frozen-lockfile` and confirm exit 0 (no dependency changes this slice). If Knip flags `BlocksInput`/`useBlockRegistry` as unused, confirm they're re-exported from `index.ts`.

- [ ] **Step 4: Add a changeset and commit**

```bash
# .changeset/quoin-admin-blocks-field.md → '"@quoin/admin": minor'
# body: "admin: blocks collection fields now render the visual block canvas in the document form (via @quoin/react's BlockCanvas) with reorder/add/remove and inline block editing; adds a BlockRegistryProvider and an AdminApp `blocks` prop"
git add packages/admin/src/index.ts .changeset
git commit -m "feat(admin): expose the blocks field public API"
```

---

## Self-Review

**1. Spec coverage (§4, §5, §6.1):**

- The visual block editor is **one field type** (`blocks`) resolved from the shared input registry — a `blocks` field now renders the canvas in the document form (Tasks 2, 3). ✓
- Blocks render through a `BlockRegistry` inside an edit-mode `QuoinFieldProvider`, so blocks' inline `useField` content editing works (provided by `@quoin/react`'s `BlockRenderer`; wired via `BlockCanvas`). ✓
- Reorder (dnd + up/down), add-below, remove, and an add-block palette to bootstrap an empty field (Task 2). ✓
- The block array is the field value → stored, validated, serialized, and Publishable with no changes (blocks round-trip as an array through the store). ✓
- The registry is app-provided (React components), via `AdminApp`'s `blocks` prop + `BlockRegistryProvider` (Tasks 1, 4). ✓

**2. Placeholder scan:** No TBD/TODO. The "unsupported field type" fallback in `Field` remains for still-deferred types (media, `link`, `reference`, `color`, `list`, `group`, `code`, `json`, `multiselect`) — its test is retargeted to `image`.

**3. Type/name consistency:** `BlocksInput` matches `BuiltinInputComponent` (`(props: BuiltinInputProps) => ReactNode`), slotting into `BUILTIN_INPUTS` and flowing through `resolveInput` → `Field`. `Field` passes the new optional `BuiltinInputProps.docKey`; `BlocksInput` reads it (defaulting to `''` defensively) with `useEditorStore()` + `useBlockRegistry()`, delegating to `@quoin/react`'s `BlockCanvas`/`useBlockList` (`blocksPath = def.name`). `BlockInstance`/`BlockRegistry`/`BlockProps` come from `@quoin/react`. `AdminApp.blocks?: BlockRegistry` feeds `BlockRegistryProvider`.

**Deferred (explicit, each a later slice):**

- **Iframe canvas host (`CanvasFrame`) + isomorphic site styles** — this slice renders blocks inline in the admin form; rendering them in the user's real site shell/CSS via the iframe is the next canvas slice.
- **Per-block options sidebar** (editing a block's `options` via `block.config.ts` fields) — blocks render with their current `options`; inline `fields` are editable now, `options` editing is a later slice (the "field sidebar" surface, §5.1).
- **Add-block palette UX** — this slice ships plain `Add <name>` buttons; a categorized popover/palette (block categories, previews) is a refinement.
- **Nested blocks-in-blocks paths and `list`/`group` field types** — `blocksPath` here is a top-level field name.
- **`@quoin/react` a11y follow-up** already noted: label/`id` association for field editors.
