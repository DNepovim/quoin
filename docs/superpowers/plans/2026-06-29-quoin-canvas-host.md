# @quoin/react Canvas Host Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the **structural visual canvas** for `@quoin/react`: render an ordered list of block instances faithfully inside an `<iframe>` (production styles injected, single React tree via portal), resolve block components from a registry, and provide block-level editing — drag/reorder (dnd-kit) plus per-block move/add/remove controls — all driven through the existing editor store so they participate in undo/redo and the working set.

**Architecture:** A `CanvasFrame` mounts an `<iframe>`, injects the site's compiled stylesheet links into its `<head>`, and `createPortal`s its children into the iframe `<body>` (one React tree → context flows; iframe → style isolation). `BlockCanvas` reads the blocks-field array from the store via a `useBlockList` hook, renders each instance through `BlockRenderer` (which wraps the user's block component in a `QuoinFieldProvider` so `useField` resolves the right path), and wraps the list in dnd-kit's sortable context with per-block controls. All mutations (move/insert/remove) go through `store.setValue` on the blocks-field path, so they are undoable.

**Tech Stack:** React 19, `@dnd-kit/core` + `/sortable` + `/modifiers` + `/utilities`, `react-dom` `createPortal`, `@quoin/react` runtime (store, `QuoinFieldProvider`, `useField`), `@quoin/core` types, Vitest 3 + `@testing-library/react` + jsdom.

**Spec:** `docs/superpowers/specs/2026-06-23-git-cms-visual-editor-design.md` (§5 visual editor / canvas, §5.1 block-canvas interaction, §6.2 working set).

## Global Constraints

- **Package:** `@quoin/react` (extends the existing runtime package). New code lives under `packages/react/src/canvas/`. ESM, React 19 peer.
- **Everything mutates through the store.** Block list operations call `store.setValue(docKey, blocksPath, nextArray)` — never a bespoke history mechanism — so they ride the existing command-pattern undo/redo and dirty tracking.
- **Path convention:** a block instance's fields live at `\`${blocksPath}.${index}.fields\``; `BlockRenderer`sets`QuoinFieldProvider`'s `blockPath`to exactly that, and`blockId`to`instance.id`.
- **Block instance shape** (matches `@quoin/core`'s `blocks` field schema): `{ block: string; id: string; fields?: Record<string,unknown>; options?: Record<string,unknown> }`.
- **Test scope (jsdom):** TDD-test the logic and wiring — array ops, `useBlockList`, `BlockRenderer` provider wiring (a child `useField` reads the right value), `injectStyles`, and the per-block **control buttons** (which reorder/add/remove via the store). **Out of unit-test scope (manual/browser-mode follow-up):** real pointer drag gestures, iframe pixel/layout fidelity, font metrics. If a jsdom limitation blocks a test (e.g. portaling into an iframe document), the implementer narrows that one test to what jsdom supports and says so in the report — never weaken an assertion to force a pass.
- **Out of scope (separate "in-place editing" plan):** contentEditable/`use-editable` text editing, Tiptap richtext, the admin sidebar, block-type "add" picker UI (this plan accepts an injected default-block factory).
- **Commits:** Conventional Commits (commitlint active). Use `feat(react):` / `test(react):`.

## File structure

```
packages/react/src/canvas/
  types.ts            BlockInstance, BlockComponent, BlockRegistry
  block-ops.ts        moveBlock / insertBlock / removeBlock (pure)
  useBlockList.ts     store-backed blocks-field hook
  BlockRenderer.tsx   resolve component + wrap in QuoinFieldProvider; UnknownBlock fallback
  head.ts             injectStyles(doc, hrefs)
  CanvasFrame.tsx     iframe host (inject styles + portal children into body)
  BlockCanvas.tsx     sortable list + per-block controls
  index.ts            (the package barrel; extended in the final task)
```

---

### Task 1: Add dnd-kit dependencies

**Files:**

- Modify: `packages/react/package.json`

**Interfaces:**

- Consumes: the existing `@quoin/react` package.
- Produces: dnd-kit available under `@quoin/react`.

- [ ] **Step 1: Add to `packages/react/package.json` `dependencies`**

```json
"@dnd-kit/core": "^6.3.0",
"@dnd-kit/modifiers": "^9.0.0",
"@dnd-kit/sortable": "^10.0.0",
"@dnd-kit/utilities": "^3.2.2"
```

(Keep existing `@quoin/core`, `immer`, `zustand` entries.)

- [ ] **Step 2: Install**

Run: `pnpm install`
Expected: the four dnd-kit packages resolve under `@quoin/react` with no peer conflict against React 19.

> If `pnpm install` reports a React 19 peer conflict for any dnd-kit package, report BLOCKED with the exact message (do not force-resolve) — the controller will adjust the version range.

- [ ] **Step 3: Commit**

```bash
git add packages/react/package.json pnpm-lock.yaml
git commit -m "chore(react): add dnd-kit deps for the block canvas"
```

---

### Task 2: Canvas types

**Files:**

- Create: `packages/react/src/canvas/types.ts`

**Interfaces:**

- Consumes: `BlockProps` (from `../types`).
- Produces: `BlockInstance`, `BlockComponent`, `BlockRegistry`. Consumed by every later canvas task.

- [ ] **Step 1: Create `packages/react/src/canvas/types.ts`**

```ts
import type { ComponentType } from 'react'
import type { BlockProps } from '../types'

/** A placed block in a blocks-field array. Matches @quoin/core's `blocks` schema. */
export interface BlockInstance {
  block: string
  id: string
  fields?: Record<string, unknown>
  options?: Record<string, unknown>
}

/** A user-authored block component (receives typed `options`). */
export type BlockComponent = ComponentType<BlockProps>

/** Maps a block name to its component. */
export type BlockRegistry = Record<string, BlockComponent>
```

- [ ] **Step 2: Typecheck**

Run: `pnpm --filter @quoin/react exec tsc --noEmit`
Expected: exit 0.

- [ ] **Step 3: Commit**

```bash
git add packages/react/src/canvas/types.ts
git commit -m "feat(react): add canvas block-instance and registry types"
```

---

### Task 3: Pure block-array operations

**Files:**

- Create: `packages/react/src/canvas/block-ops.ts`
- Test: `packages/react/src/canvas/block-ops.test.ts`

**Interfaces:**

- Consumes: `BlockInstance` (Task 2).
- Produces: `moveBlock`, `insertBlock`, `removeBlock` — pure, immutable array transforms. Used by `useBlockList` (Task 4).

- [ ] **Step 1: Write the failing test**

`packages/react/src/canvas/block-ops.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { insertBlock, moveBlock, removeBlock } from './block-ops'
import type { BlockInstance } from './types'

const b = (id: string): BlockInstance => ({ block: 'x', id })
const ids = (arr: BlockInstance[]) => arr.map((x) => x.id)

describe('block-ops', () => {
  it('moveBlock reorders without mutating the input', () => {
    const input = [b('a'), b('b'), b('c')]
    const out = moveBlock(input, 0, 2)
    expect(ids(out)).toEqual(['b', 'c', 'a'])
    expect(ids(input)).toEqual(['a', 'b', 'c']) // unchanged
  })

  it('insertBlock inserts at the index', () => {
    expect(ids(insertBlock([b('a'), b('c')], 1, b('b')))).toEqual(['a', 'b', 'c'])
  })

  it('removeBlock removes at the index', () => {
    expect(ids(removeBlock([b('a'), b('b'), b('c')], 1))).toEqual(['a', 'c'])
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @quoin/react test -- block-ops`
Expected: FAIL — cannot find module `./block-ops`.

- [ ] **Step 3: Implement `packages/react/src/canvas/block-ops.ts`**

```ts
import type { BlockInstance } from './types'

export function moveBlock(blocks: BlockInstance[], from: number, to: number): BlockInstance[] {
  const next = blocks.slice()
  const [item] = next.splice(from, 1)
  if (item !== undefined) next.splice(to, 0, item)
  return next
}

export function insertBlock(
  blocks: BlockInstance[],
  index: number,
  instance: BlockInstance,
): BlockInstance[] {
  const next = blocks.slice()
  next.splice(index, 0, instance)
  return next
}

export function removeBlock(blocks: BlockInstance[], index: number): BlockInstance[] {
  const next = blocks.slice()
  next.splice(index, 1)
  return next
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @quoin/react test -- block-ops`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/canvas/block-ops.ts packages/react/src/canvas/block-ops.test.ts
git commit -m "feat(react): add pure block-array operations"
```

---

### Task 4: `useBlockList` store-backed hook

**Files:**

- Create: `packages/react/src/canvas/useBlockList.ts`
- Test: `packages/react/src/canvas/useBlockList.test.tsx`

**Interfaces:**

- Consumes: `EditorStore` (`../store/editor`), block-ops (Task 3), `BlockInstance` (Task 2), `zustand` `useStore`.
- Produces: `useBlockList(store, docKey, path): { blocks, move, insert, remove }`. Reads the blocks array reactively; writes go through `store.setValue` (undoable).

- [ ] **Step 1: Write the failing test**

`packages/react/src/canvas/useBlockList.test.tsx`:

```tsx
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createEditorStore } from '../store/editor'
import type { BlockInstance } from './types'
import { useBlockList } from './useBlockList'

const b = (id: string): BlockInstance => ({ block: 'x', id })

function setup() {
  const store = createEditorStore()
  store.getState().open('home', {
    collection: 'home',
    data: { body: [b('a'), b('b')] },
    baseData: { body: [b('a'), b('b')] },
  })
  const { result } = renderHook(() => useBlockList(store, 'home', 'body'))
  return { store, result }
}

describe('useBlockList', () => {
  it('reads the blocks array from the store', () => {
    const { result } = setup()
    expect(result.current.blocks.map((x) => x.id)).toEqual(['a', 'b'])
  })

  it('move/insert/remove write back through the store (and are dirty/undoable)', () => {
    const { store, result } = setup()
    act(() => result.current.move(0, 1))
    expect((store.getState().getValue('home', 'body') as BlockInstance[]).map((x) => x.id)).toEqual(
      ['b', 'a'],
    )
    expect(store.getState().isDirty('home')).toBe(true)

    act(() => result.current.insert(0, b('z')))
    expect((store.getState().getValue('home', 'body') as BlockInstance[]).map((x) => x.id)).toEqual(
      ['z', 'b', 'a'],
    )

    act(() => result.current.remove(1))
    expect((store.getState().getValue('home', 'body') as BlockInstance[]).map((x) => x.id)).toEqual(
      ['z', 'a'],
    )

    act(() => store.getState().undo())
    expect((store.getState().getValue('home', 'body') as BlockInstance[]).map((x) => x.id)).toEqual(
      ['z', 'b', 'a'],
    )
  })

  it('returns an empty array when the path holds nothing', () => {
    const store = createEditorStore()
    store.getState().open('home', { collection: 'home', data: {}, baseData: {} })
    const { result } = renderHook(() => useBlockList(store, 'home', 'body'))
    expect(result.current.blocks).toEqual([])
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @quoin/react test -- useBlockList`
Expected: FAIL — cannot find module `./useBlockList`.

- [ ] **Step 3: Implement `packages/react/src/canvas/useBlockList.ts`**

```ts
import { useStore } from 'zustand'
import type { EditorStore } from '../store/editor'
import { insertBlock, moveBlock, removeBlock } from './block-ops'
import type { BlockInstance } from './types'

export interface BlockListApi {
  blocks: BlockInstance[]
  move: (from: number, to: number) => void
  insert: (index: number, instance: BlockInstance) => void
  remove: (index: number) => void
}

export function useBlockList(store: EditorStore, docKey: string, path: string): BlockListApi {
  const blocks = useStore(
    store,
    (s) => (s.getValue(docKey, path) as BlockInstance[] | undefined) ?? [],
  )
  const write = (next: BlockInstance[]) => store.getState().setValue(docKey, path, next)
  return {
    blocks,
    move: (from, to) => write(moveBlock(blocks, from, to)),
    insert: (index, instance) => write(insertBlock(blocks, index, instance)),
    remove: (index) => write(removeBlock(blocks, index)),
  }
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @quoin/react test -- useBlockList`
Expected: PASS (including the undo assertion — proves writes go through the command stack).

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/canvas/useBlockList.ts packages/react/src/canvas/useBlockList.test.tsx
git commit -m "feat(react): add store-backed useBlockList hook"
```

---

### Task 5: `BlockRenderer` + `UnknownBlock`

**Files:**

- Create: `packages/react/src/canvas/BlockRenderer.tsx`
- Test: `packages/react/src/canvas/BlockRenderer.test.tsx`

**Interfaces:**

- Consumes: `QuoinFieldProvider` (`../context/FieldContext`), `EditorStore`, `BlockInstance`/`BlockRegistry` (Task 2).
- Produces: `BlockRenderer` (resolves the component, wraps it in a provider with `blockPath = \`${blocksPath}.${index}.fields\``+`blockId = instance.id`, passes `options`) and `UnknownBlock`.

- [ ] **Step 1: Write the failing test**

`packages/react/src/canvas/BlockRenderer.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useField } from '../hooks/useField'
import { createEditorStore } from '../store/editor'
import type { BlockProps } from '../types'
import { BlockRenderer } from './BlockRenderer'
import type { BlockInstance, BlockRegistry } from './types'

function Hero({ options }: BlockProps) {
  const title = useField({ name: 'title', type: 'text' })
  return (
    <div>
      <h1>{title.children as string}</h1>
      <span data-testid="variant">{String((options as { variant?: string }).variant)}</span>
    </div>
  )
}
const registry: BlockRegistry = { hero: Hero }

function setup(instance: BlockInstance) {
  const store = createEditorStore()
  store.getState().open('home', {
    collection: 'home',
    data: { body: [instance] },
    baseData: { body: [instance] },
  })
  return store
}

describe('BlockRenderer', () => {
  it('renders the resolved component with field value (via provider path) and options', () => {
    const store = setup({
      block: 'hero',
      id: 'b1',
      fields: { title: 'Hello' },
      options: { variant: 'centered' },
    })
    render(
      <BlockRenderer
        instance={{
          block: 'hero',
          id: 'b1',
          fields: { title: 'Hello' },
          options: { variant: 'centered' },
        }}
        index={0}
        blocksPath="body"
        registry={registry}
        store={store}
        docKey="home"
        mode="edit"
      />,
    )
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Hello')
    expect(screen.getByTestId('variant')).toHaveTextContent('centered')
  })

  it('renders UnknownBlock for an unregistered block name', () => {
    const store = setup({ block: 'nope', id: 'b1' })
    render(
      <BlockRenderer
        instance={{ block: 'nope', id: 'b1' }}
        index={0}
        blocksPath="body"
        registry={registry}
        store={store}
        docKey="home"
        mode="edit"
      />,
    )
    expect(screen.getByText(/unknown block/i)).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @quoin/react test -- BlockRenderer`
Expected: FAIL — cannot find module `./BlockRenderer`.

- [ ] **Step 3: Implement `packages/react/src/canvas/BlockRenderer.tsx`**

```tsx
import { QuoinFieldProvider } from '../context/FieldContext'
import type { EditorStore } from '../store/editor'
import type { BlockInstance, BlockRegistry } from './types'

export interface BlockRendererProps {
  instance: BlockInstance
  index: number
  blocksPath: string
  registry: BlockRegistry
  store: EditorStore
  docKey: string
  mode: 'edit' | 'public'
}

export function UnknownBlock({ name }: { name: string }) {
  return <div data-quoin-unknown-block={name}>Unknown block: {name}</div>
}

export function BlockRenderer({
  instance,
  index,
  blocksPath,
  registry,
  store,
  docKey,
  mode,
}: BlockRendererProps) {
  const Component = registry[instance.block]
  if (!Component) return <UnknownBlock name={instance.block} />
  return (
    <QuoinFieldProvider
      mode={mode}
      store={store}
      docKey={docKey}
      blockId={instance.id}
      blockPath={`${blocksPath}.${index}.fields`}
    >
      <Component options={instance.options ?? {}} />
    </QuoinFieldProvider>
  )
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @quoin/react test -- BlockRenderer`
Expected: PASS (the heading text proves `blockPath` `body.0.fields` + `useField('title')` resolved `body.0.fields.title`).

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/canvas/BlockRenderer.tsx packages/react/src/canvas/BlockRenderer.test.tsx
git commit -m "feat(react): add BlockRenderer with field-provider wiring"
```

---

### Task 6: `injectStyles` + `CanvasFrame` (iframe host)

**Files:**

- Create: `packages/react/src/canvas/head.ts`
- Create: `packages/react/src/canvas/CanvasFrame.tsx`
- Test: `packages/react/src/canvas/head.test.ts`
- Test: `packages/react/src/canvas/CanvasFrame.test.tsx`

**Interfaces:**

- Consumes: `react-dom` `createPortal`.
- Produces: `injectStyles(doc, hrefs): HTMLLinkElement[]` (pure DOM) and `CanvasFrame({ styles?, title?, children })` — mounts an iframe, injects stylesheet links into its `<head>`, portals `children` into its `<body>`.

- [ ] **Step 1: Write the failing test for `injectStyles`**

`packages/react/src/canvas/head.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { injectStyles } from './head'

describe('injectStyles', () => {
  it('appends one stylesheet link per href to the document head', () => {
    const doc = document.implementation.createHTMLDocument('t')
    const created = injectStyles(doc, ['/site.css', 'https://fonts.example/css'])
    const links = [...doc.head.querySelectorAll('link[rel="stylesheet"]')] as HTMLLinkElement[]
    expect(links.map((l) => l.getAttribute('href'))).toEqual([
      '/site.css',
      'https://fonts.example/css',
    ])
    expect(created).toHaveLength(2)
  })

  it('does nothing for an empty list', () => {
    const doc = document.implementation.createHTMLDocument('t')
    expect(injectStyles(doc, [])).toEqual([])
    expect(doc.head.querySelectorAll('link').length).toBe(0)
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @quoin/react test -- head`
Expected: FAIL — cannot find module `./head`.

- [ ] **Step 3: Implement `packages/react/src/canvas/head.ts`**

```ts
/** Append a stylesheet <link> per href into the given document head. Returns the created links. */
export function injectStyles(doc: Document, hrefs: string[]): HTMLLinkElement[] {
  return hrefs.map((href) => {
    const link = doc.createElement('link')
    link.rel = 'stylesheet'
    link.href = href
    doc.head.appendChild(link)
    return link
  })
}
```

- [ ] **Step 4: Run to verify `head` passes**

Run: `pnpm --filter @quoin/react test -- head`
Expected: PASS.

- [ ] **Step 5: Implement `packages/react/src/canvas/CanvasFrame.tsx`**

```tsx
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { injectStyles } from './head'

export interface CanvasFrameProps {
  /** Stylesheet hrefs (site CSS + fonts) injected into the iframe head for production fidelity. */
  styles?: string[]
  title?: string
  children: ReactNode
}

/** Hosts the block tree inside a style-isolated iframe; children render via portal into the iframe body. */
export function CanvasFrame({ styles = [], title = 'Quoin canvas', children }: CanvasFrameProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [body, setBody] = useState<HTMLElement | null>(null)

  useEffect(() => {
    const doc = iframeRef.current?.contentDocument
    if (!doc) return
    injectStyles(doc, styles)
    setBody(doc.body)
  }, [styles])

  return (
    <>
      <iframe
        ref={iframeRef}
        title={title}
        data-quoin-canvas=""
        style={{ width: '100%', height: '100%', border: 0 }}
      />
      {body ? createPortal(children, body) : null}
    </>
  )
}
```

- [ ] **Step 6: Write the `CanvasFrame` test**

`packages/react/src/canvas/CanvasFrame.test.tsx`:

```tsx
import { render, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CanvasFrame } from './CanvasFrame'

describe('CanvasFrame', () => {
  it('renders an iframe and injects styles into its head', async () => {
    const { container } = render(
      <CanvasFrame styles={['/site.css']}>
        <p data-testid="child">hi</p>
      </CanvasFrame>,
    )
    const iframe = container.querySelector('iframe[data-quoin-canvas]') as HTMLIFrameElement
    expect(iframe).toBeTruthy()
    await waitFor(() => {
      const doc = iframe.contentDocument!
      expect(doc.head.querySelector('link[rel="stylesheet"][href="/site.css"]')).toBeTruthy()
    })
  })
})
```

> jsdom note: this test asserts the iframe is present and `injectStyles` ran against its `contentDocument.head` (the deterministic part). It does NOT assert the portaled child is visible inside the iframe body — portal-into-iframe rendering is unreliable to query in jsdom. If `iframe.contentDocument` is `null` in this jsdom version even after `waitFor`, narrow the test to assert the iframe element + `data-quoin-canvas` presence and `injectStyles` via a direct unit call (Step 1 already covers `injectStyles`), and note the portal/body rendering as browser/manual validation in the report. Do not delete the `injectStyles` head assertion unless jsdom genuinely cannot provide `contentDocument`.

- [ ] **Step 7: Run to verify `CanvasFrame` passes**

Run: `pnpm --filter @quoin/react test -- CanvasFrame`
Expected: PASS (or the narrowed form per the note, with the narrowing explained in the report).

- [ ] **Step 8: Commit**

```bash
git add packages/react/src/canvas/head.ts packages/react/src/canvas/head.test.ts packages/react/src/canvas/CanvasFrame.tsx packages/react/src/canvas/CanvasFrame.test.tsx
git commit -m "feat(react): add iframe CanvasFrame and style injection"
```

---

### Task 7: `BlockCanvas` — sortable list + per-block controls

**Files:**

- Create: `packages/react/src/canvas/BlockCanvas.tsx`
- Test: `packages/react/src/canvas/BlockCanvas.test.tsx`

**Interfaces:**

- Consumes: `useBlockList` (Task 4), `BlockRenderer` (Task 5), `EditorStore`, `BlockInstance`/`BlockRegistry` (Task 2), dnd-kit.
- Produces: `BlockCanvas({ store, docKey, mode, registry, blocksPath, makeDefaultBlock? })` — a vertical sortable list of `BlockRenderer`s with per-block controls (move up, move down, add-below, remove). Drag reordering and the controls both call `useBlockList`'s ops.

- [ ] **Step 1: Write the failing test**

`packages/react/src/canvas/BlockCanvas.test.tsx`:

```tsx
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createEditorStore } from '../store/editor'
import type { BlockProps } from '../types'
import { BlockCanvas } from './BlockCanvas'
import type { BlockInstance, BlockRegistry } from './types'

function Stub(_: BlockProps) {
  return <div>stub</div>
}
const registry: BlockRegistry = { x: Stub }
const b = (id: string): BlockInstance => ({ block: 'x', id })

function setup() {
  const store = createEditorStore()
  store.getState().open('home', {
    collection: 'home',
    data: { body: [b('a'), b('b'), b('c')] },
    baseData: { body: [b('a'), b('b'), b('c')] },
  })
  render(
    <BlockCanvas
      store={store}
      docKey="home"
      mode="edit"
      registry={registry}
      blocksPath="body"
      makeDefaultBlock={() => b('NEW')}
    />,
  )
  const order = () =>
    (store.getState().getValue('home', 'body') as BlockInstance[]).map((x) => x.id)
  return { store, order }
}

const ids = ['a', 'b', 'c']

describe('BlockCanvas controls', () => {
  it('renders one controls group + block per instance', () => {
    setup()
    // each block exposes a labelled controls group keyed by id
    for (const id of ids) expect(screen.getByTestId(`block-${id}`)).toBeInTheDocument()
  })

  it('move-down reorders via the store', () => {
    const { order } = setup()
    const group = within(screen.getByTestId('block-a'))
    group.getByRole('button', { name: /move down/i }).click()
    expect(order()).toEqual(['b', 'a', 'c'])
  })

  it('move-up reorders via the store', () => {
    const { order } = setup()
    within(screen.getByTestId('block-c'))
      .getByRole('button', { name: /move up/i })
      .click()
    expect(order()).toEqual(['a', 'c', 'b'])
  })

  it('remove deletes the block', () => {
    const { order } = setup()
    within(screen.getByTestId('block-b'))
      .getByRole('button', { name: /remove/i })
      .click()
    expect(order()).toEqual(['a', 'c'])
  })

  it('add inserts a new block below', () => {
    const { order } = setup()
    within(screen.getByTestId('block-a'))
      .getByRole('button', { name: /add below/i })
      .click()
    expect(order()).toEqual(['a', 'NEW', 'b', 'c'])
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @quoin/react test -- BlockCanvas`
Expected: FAIL — cannot find module `./BlockCanvas`.

- [ ] **Step 3: Implement `packages/react/src/canvas/BlockCanvas.tsx`**

```tsx
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { restrictToVerticalAxis } from '@dnd-kit/modifiers'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { EditorStore } from '../store/editor'
import { BlockRenderer } from './BlockRenderer'
import type { BlockInstance, BlockRegistry } from './types'
import { useBlockList } from './useBlockList'

export interface BlockCanvasProps {
  store: EditorStore
  docKey: string
  mode: 'edit' | 'public'
  registry: BlockRegistry
  blocksPath: string
  /** Factory for the block inserted by the "add below" control. */
  makeDefaultBlock?: () => BlockInstance
}

interface SortableBlockProps {
  instance: BlockInstance
  index: number
  total: number
  controls: boolean
  onMoveUp: () => void
  onMoveDown: () => void
  onAddBelow: () => void
  onRemove: () => void
  children: React.ReactNode
  dragRef: (node: HTMLElement | null) => void
}

function SortableBlock(props: SortableBlockProps) {
  const sortable = useSortable({ id: props.instance.id })
  const style = {
    transform: CSS.Transform.toString(sortable.transform),
    transition: sortable.transition,
  }
  return (
    <div ref={sortable.setNodeRef} style={style} data-testid={`block-${props.instance.id}`}>
      {props.controls && (
        <div role="group" aria-label={`Block ${props.instance.id} controls`}>
          <button
            type="button"
            aria-label="Move up"
            disabled={props.index === 0}
            onClick={props.onMoveUp}
          >
            ↑
          </button>
          <button
            type="button"
            aria-label="Move down"
            disabled={props.index === props.total - 1}
            onClick={props.onMoveDown}
          >
            ↓
          </button>
          <button type="button" aria-label="Add below" onClick={props.onAddBelow}>
            +
          </button>
          <button type="button" aria-label="Remove" onClick={props.onRemove}>
            ✕
          </button>
          <button
            type="button"
            aria-label="Drag"
            ref={sortable.setActivatorNodeRef}
            {...sortable.attributes}
            {...sortable.listeners}
          >
            ⠿
          </button>
        </div>
      )}
      {props.children}
    </div>
  )
}

export function BlockCanvas({
  store,
  docKey,
  mode,
  registry,
  blocksPath,
  makeDefaultBlock,
}: BlockCanvasProps) {
  const { blocks, move, insert, remove } = useBlockList(store, docKey, blocksPath)
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const from = blocks.findIndex((x) => x.id === active.id)
    const to = blocks.findIndex((x) => x.id === over.id)
    if (from !== -1 && to !== -1) move(from, to)
  }

  const controls = mode === 'edit'

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis]}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
        {blocks.map((instance, index) => (
          <SortableBlock
            key={instance.id}
            instance={instance}
            index={index}
            total={blocks.length}
            controls={controls}
            onMoveUp={() => move(index, index - 1)}
            onMoveDown={() => move(index, index + 1)}
            onAddBelow={() => makeDefaultBlock && insert(index + 1, makeDefaultBlock())}
            onRemove={() => remove(index)}
            dragRef={() => {}}
          >
            <BlockRenderer
              instance={instance}
              index={index}
              blocksPath={blocksPath}
              registry={registry}
              store={store}
              docKey={docKey}
              mode={mode}
            />
          </SortableBlock>
        ))}
      </SortableContext>
    </DndContext>
  )
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @quoin/react test -- BlockCanvas`
Expected: PASS — all control-button reorderings/add/remove mutate the store order as asserted.

> If a dnd-kit hook errors under jsdom/React 19 (e.g. `useSortable` requiring a layout API jsdom lacks), report the exact error. Likely fixes within scope: ensure `DndContext` wraps `SortableContext`, and that `useSortable` is only called inside a `SortableContext`. Do not stub out dnd-kit to force a pass — if it genuinely cannot mount in jsdom, report DONE_WITH_CONCERNS with the error so the controller can decide (the control-button logic may need extraction to remain testable).

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/canvas/BlockCanvas.tsx packages/react/src/canvas/BlockCanvas.test.tsx
git commit -m "feat(react): add sortable BlockCanvas with per-block controls"
```

---

### Task 8: Barrel exports + full verification

**Files:**

- Modify: `packages/react/src/index.ts`

**Interfaces:**

- Consumes: every canvas module.
- Produces: the canvas public surface, exported from the existing `@quoin/react` barrel (appended, not replacing the runtime exports).

- [ ] **Step 1: Append canvas exports to `packages/react/src/index.ts`**

Add these lines to the existing barrel (do NOT remove the runtime-core exports already present):

```ts
// Canvas
export { CanvasFrame } from './canvas/CanvasFrame'
export type { CanvasFrameProps } from './canvas/CanvasFrame'
export { injectStyles } from './canvas/head'
export { BlockRenderer, UnknownBlock } from './canvas/BlockRenderer'
export type { BlockRendererProps } from './canvas/BlockRenderer'
export { BlockCanvas } from './canvas/BlockCanvas'
export type { BlockCanvasProps } from './canvas/BlockCanvas'
export { useBlockList } from './canvas/useBlockList'
export type { BlockListApi } from './canvas/useBlockList'
export { moveBlock, insertBlock, removeBlock } from './canvas/block-ops'
export type { BlockInstance, BlockComponent, BlockRegistry } from './canvas/types'
```

- [ ] **Step 2: Run the full package gate**

Run: `pnpm --filter @quoin/react test && pnpm --filter @quoin/react build && pnpm --filter @quoin/react typecheck && pnpm --filter @quoin/react lint`
Expected: all pass; `dist/index.js` + `dist/index.d.ts` produced.

- [ ] **Step 3: Run the workspace check**

Run: `pnpm check`
Expected: PASS across the workspace (build, typecheck, lint, test, format:check, knip). If Knip flags a canvas export as unused, confirm it is re-exported from `index.ts` (entry exports are not reported); if it flags a real unused internal, address it.

- [ ] **Step 4: Add a changeset and commit**

```bash
# create .changeset/quoin-canvas-host.md with frontmatter '"@quoin/react": minor'
# and body: "canvas host: iframe frame, block registry/renderer, sortable block canvas with controls"
git add packages/react/src/index.ts .changeset
git commit -m "feat(react): expose canvas host public API"
```

---

## Self-Review

**Spec coverage:**

- Iframe canvas with injected production styles + portal (single React tree) (§5) → Task 6 (`CanvasFrame` + `injectStyles`). ✓
- Block registry + rendering the user's block components, wired so `useField` resolves per-block paths (§5, §4) → Tasks 2, 5. ✓
- Block CRUD + reorder via dnd-kit + per-block controls (§5.1) → Tasks 3, 4, 7. ✓
- All mutations through the store → undo/redo + working set (§6.2) → Task 4 (`useBlockList` writes via `setValue`; test asserts dirty + undo). ✓
- **Deferred (stated, with reason):** in-place contentEditable/`use-editable` text editing + Tiptap richtext (their own plan — the editable seam needs dedicated design + browser tests); the admin sidebar; a block-type add picker (this plan takes a `makeDefaultBlock` factory). The `{ blocks, globalCss, Shell }` block-package contract (§5) — `CanvasFrame` takes `styles` (the globalCss part); a `Shell` wrapper prop is a thin future addition, noted not built.

**Placeholder scan:** No TBD/TODO. The two jsdom-limitation notes (Task 6 CanvasFrame portal, Task 7 dnd-kit mount) give concrete fallback instructions and require the implementer to report any narrowing — they do not pre-weaken assertions.

**Type/name consistency:** `BlockInstance`/`BlockRegistry` (Task 2) flow into Tasks 4/5/7 unchanged. `useBlockList` signature `(store, docKey, path)` returning `{blocks, move, insert, remove}` (Task 4) is consumed verbatim by `BlockCanvas` (Task 7). `BlockRenderer`'s prop set (Task 5) matches how `BlockCanvas` invokes it. The blocks-field path convention (`${blocksPath}.${index}.fields`) is identical in `BlockRenderer` and is the same document shape `useBlockList` reads at `blocksPath`. Barrel names (Task 8) all exist in their modules. Consumes `@quoin/react` runtime (`createEditorStore`, `QuoinFieldProvider`, `useField`) and `@quoin/core` types as merged on main.
