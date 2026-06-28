# @quoin/react Runtime Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the React-free-of-DOM **runtime contract** of `@quoin/react` — the editor store (multi-document working set + command-pattern undo/redo + field registry), the field context/provider, the isomorphic `useField` hook, `defineInput`, and the `BlockProps` types — so blocks and the admin have a stable, tested API to build on.

**Architecture:** A single Zustand (vanilla) store holds the working set (edits across documents), an undo/redo command stack, and the per-block field registry. A `QuoinFieldProvider` exposes `{ mode, store, docKey, blockId, blockPath }` via context. `useField` is isomorphic: it always reads its value from the store via `useStore`, and in **edit** mode additionally returns a `setValue` + edit markers and registers the field for the sidebar; in **public** mode it returns just the value-shaped result. Hooks are always called unconditionally (store-backed in both modes) to stay rules-of-hooks-safe.

**Tech Stack:** React 19, Zustand 5, Immer 10, `@quoin/core` (workspace), Vitest 3 + `@testing-library/react` 16 + jsdom.

**Spec:** `docs/superpowers/specs/2026-06-23-git-cms-visual-editor-design.md` (§4 `useField`/`BlockProps`, §5 editor, §6.1 inputs, §6.2 working set + undo/redo).

## Global Constraints

- **Package:** `@quoin/react`, ESM, tsup; skeleton (`packages/react`) exists from the scaffold plan.
- **React 19** as a **peerDependency** (`^19`); the **React Compiler is applied by the consuming app's build**, not this library — so no Babel/compiler wiring here.
- **No iframe / contentEditable / dnd in this plan** — those (the canvas host) are the next plan, browser-mode tested. `useField`'s edit return here includes `value`, `setValue`, and a `data-quoin-field` marker; the contentEditable `ref`/`onInput` wiring is layered on in the canvas plan.
- **One store** (Zustand vanilla) holds: `documents` (working set), `history`/`cursor` (undo/redo), and `fields` (per-block registry). Mutations go through Immer.
- **Hooks called unconditionally** — `useField` always calls `useStore` + `useEffect`; behavior branches on `ctx.mode` inside.
- **Tests:** jsdom via a per-package `vitest.config.ts`; `@testing-library/react` for hooks/components.
- **Commits:** Conventional Commits. Use `feat(react):` / `test(react):` etc.
- **Out of scope:** iframe canvas host, `use-editable`/Tiptap in-place editing, dnd-kit reorder, the admin UI, `defineInput` _component rendering_ (only the registry + contract type live here).

## File structure

```
packages/react/
  vitest.config.ts          jsdom environment
  src/
    utils/path.ts           getPath / setPath (Immer)
    store/editor.ts         createEditorStore (working set, undo/redo, field registry)
    context/FieldContext.tsx QuoinFieldProvider, useFieldContext
    hooks/useField.ts       isomorphic useField
    inputs/defineInput.tsx  defineInput + createInputRegistry
    types.ts                BlockProps, FieldValue, InferOptions, FieldInput, FieldReturn
    index.ts                public barrel
```

---

### Task 1: Dependencies, jsdom test config, clear skeleton

**Files:**

- Modify: `packages/react/package.json`
- Create: `packages/react/vitest.config.ts`
- Modify: `packages/react/src/index.ts` (clear stub)
- Delete: `packages/react/src/index.test.ts`

**Interfaces:**

- Consumes: the skeleton (scaffold plan Task 5).
- Produces: `@quoin/react` with React 19 peer, Zustand/Immer/`@quoin/core` deps, and a jsdom test environment.

- [ ] **Step 1: Update `packages/react/package.json`**

Add these blocks (keep the existing `name`, `version`, `exports`, `scripts`):

```json
"dependencies": {
  "@quoin/core": "workspace:*",
  "immer": "^10.1.0",
  "zustand": "^5.0.0"
},
"peerDependencies": {
  "react": "^19",
  "react-dom": "^19"
},
"devDependencies": {
  "@testing-library/react": "^16.1.0",
  "@types/react": "^19.0.0",
  "@types/react-dom": "^19.0.0",
  "jsdom": "^25.0.0",
  "react": "^19.0.0",
  "react-dom": "^19.0.0"
}
```

- [ ] **Step 2: Point the package tsconfig at the React base**

Edit `packages/react/tsconfig.json` to extend the React tsconfig base (JSX support):

```json
{
  "extends": "@quoin/tsconfig/react.json",
  "compilerOptions": { "outDir": "dist", "rootDir": "src" },
  "include": ["src"]
}
```

- [ ] **Step 3: Create `packages/react/vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: { environment: 'jsdom' },
})
```

- [ ] **Step 4: Clear the skeleton**

Delete `packages/react/src/index.test.ts`; replace `packages/react/src/index.ts` with:

```ts
export {}
```

- [ ] **Step 5: Install**

Run: `pnpm install`
Expected: React 19, Zustand, Immer, testing libs, jsdom resolved.

- [ ] **Step 6: Commit**

```bash
git add packages/react pnpm-lock.yaml
git commit -m "chore(react): add react 19 + zustand/immer deps and jsdom test config"
```

---

### Task 2: Path get/set utilities

**Files:**

- Create: `packages/react/src/utils/path.ts`
- Test: `packages/react/src/utils/path.test.ts`

**Interfaces:**

- Consumes: `immer`.
- Produces: `getPath(obj, 'a.b.0.c')` and `setPath(obj, path, value)` (immutable via Immer). Used by the store (Task 3).

- [ ] **Step 1: Write the failing test**

`packages/react/src/utils/path.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { getPath, setPath } from './path'

describe('getPath / setPath', () => {
  it('reads nested values (dot + numeric segments)', () => {
    const o = { a: { b: [{ c: 1 }, { c: 2 }] } }
    expect(getPath(o, 'a.b.1.c')).toBe(2)
    expect(getPath(o, 'a.missing')).toBeUndefined()
  })

  it('sets immutably, leaving the original untouched', () => {
    const o = { a: { b: 1 } }
    const next = setPath(o, 'a.b', 2)
    expect(next).toEqual({ a: { b: 2 } })
    expect(o).toEqual({ a: { b: 1 } }) // original unchanged
  })

  it('sets a top-level key', () => {
    expect(setPath({ x: 1 }, 'y', 5)).toEqual({ x: 1, y: 5 })
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @quoin/react test -- path`
Expected: FAIL — cannot find module `./path`.

- [ ] **Step 3: Implement `packages/react/src/utils/path.ts`**

```ts
import { produce } from 'immer'

export function getPath(obj: unknown, path: string): unknown {
  if (!path) return obj
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc == null || typeof acc !== 'object') return undefined
    return (acc as Record<string, unknown>)[key]
  }, obj)
}

export function setPath<T>(obj: T, path: string, value: unknown): T {
  const keys = path.split('.')
  return produce(obj, (draft) => {
    let cursor = draft as Record<string, unknown>
    for (let i = 0; i < keys.length - 1; i++) {
      const key = keys[i]!
      if (cursor[key] == null || typeof cursor[key] !== 'object') cursor[key] = {}
      cursor = cursor[key] as Record<string, unknown>
    }
    cursor[keys[keys.length - 1]!] = value
  })
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @quoin/react test -- path`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/utils/path.ts packages/react/src/utils/path.test.ts
git commit -m "feat(react): add immutable get/set path utilities"
```

---

### Task 3: Editor store (working set, undo/redo, field registry)

**Files:**

- Create: `packages/react/src/store/editor.ts`
- Test: `packages/react/src/store/editor.test.ts`

**Interfaces:**

- Consumes: `getPath`/`setPath` (Task 2), `DocumentData` + `FieldDef` (`@quoin/core`), `zustand/vanilla`.
- Produces: `createEditorStore()` returning a vanilla store with: `documents`, `open`, `getValue`, `setValue`, `isDirty`, `pendingKeys`, `discard`, `undo`/`redo`/`canUndo`/`canRedo`, and the field registry `registerField`/`unregisterField`/`getFields`. Plus exported types `DocState`, `EditorState`, `EditorStore`, `FieldInput`.

- [ ] **Step 1: Write the failing test**

`packages/react/src/store/editor.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { createEditorStore } from './editor'

const doc = () => ({ collection: 'home', data: { title: 'A' }, baseData: { title: 'A' } })

describe('editor store — working set', () => {
  it('opens a document and reads/writes values', () => {
    const s = createEditorStore().getState()
    s.open('home', doc())
    expect(s.getValue('home', 'title')).toBe('A')
    s.setValue('home', 'title', 'B')
    expect(s.getValue('home', 'title')).toBe('B')
  })

  it('tracks dirty + pending across documents', () => {
    const store = createEditorStore()
    const s = () => store.getState()
    s().open('home', doc())
    s().open('about', { collection: 'about', data: { x: 1 }, baseData: { x: 1 } })
    expect(s().pendingKeys()).toEqual([])
    s().setValue('about', 'x', 2)
    expect(s().pendingKeys()).toEqual(['about'])
    expect(s().isDirty('home')).toBe(false)
  })

  it('discard reverts to base data', () => {
    const store = createEditorStore()
    store.getState().open('home', doc())
    store.getState().setValue('home', 'title', 'B')
    store.getState().discard('home')
    expect(store.getState().getValue('home', 'title')).toBe('A')
    expect(store.getState().isDirty('home')).toBe(false)
  })
})

describe('editor store — undo/redo', () => {
  it('undoes and redoes value changes', () => {
    const store = createEditorStore()
    const s = () => store.getState()
    s().open('home', doc())
    s().setValue('home', 'title', 'B')
    s().setValue('home', 'title', 'C')
    expect(s().getValue('home', 'title')).toBe('C')
    s().undo()
    expect(s().getValue('home', 'title')).toBe('B')
    s().undo()
    expect(s().getValue('home', 'title')).toBe('A')
    expect(s().canUndo()).toBe(false)
    s().redo()
    expect(s().getValue('home', 'title')).toBe('B')
  })

  it('a new edit truncates the redo tail', () => {
    const store = createEditorStore()
    const s = () => store.getState()
    s().open('home', doc())
    s().setValue('home', 'title', 'B')
    s().undo()
    s().setValue('home', 'title', 'Z')
    expect(s().canRedo()).toBe(false)
    expect(s().getValue('home', 'title')).toBe('Z')
  })
})

describe('editor store — field registry', () => {
  it('registers and lists fields per block, de-duped by name', () => {
    const s = createEditorStore().getState()
    s.registerField('b1', { name: 'title', type: 'text' })
    s.registerField('b1', { name: 'title', type: 'text' }) // duplicate
    s.registerField('b1', { name: 'body', type: 'richtext' })
    expect(s.getFields('b1').map((f) => f.name)).toEqual(['title', 'body'])
    s.unregisterField('b1', 'title')
    expect(s.getFields('b1').map((f) => f.name)).toEqual(['body'])
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @quoin/react test -- editor`
Expected: FAIL — cannot find module `./editor`.

- [ ] **Step 3: Implement `packages/react/src/store/editor.ts`**

```ts
import type { DocumentData, FieldDef } from '@quoin/core'
import { createStore } from 'zustand/vanilla'
import { getPath, setPath } from '../utils/path'

export type FieldInput = FieldDef & { name: string }

export interface DocState {
  collection: string
  slug?: string
  locale?: string
  data: DocumentData
  baseData: DocumentData
}

interface Command {
  key: string
  path: string
  prev: unknown
  next: unknown
}

export interface EditorState {
  documents: Record<string, DocState>
  history: Command[]
  cursor: number
  fields: Record<string, FieldInput[]>
  open: (key: string, doc: DocState) => void
  getValue: (key: string, path: string) => unknown
  setValue: (key: string, path: string, value: unknown) => void
  isDirty: (key: string) => boolean
  pendingKeys: () => string[]
  discard: (key: string) => void
  undo: () => void
  redo: () => void
  canUndo: () => boolean
  canRedo: () => boolean
  registerField: (blockId: string, def: FieldInput) => void
  unregisterField: (blockId: string, name: string) => void
  getFields: (blockId: string) => FieldInput[]
}

export type EditorStore = ReturnType<typeof createEditorStore>

export function createEditorStore() {
  return createStore<EditorState>((set, get) => ({
    documents: {},
    history: [],
    cursor: -1,
    fields: {},

    open: (key, doc) => set((s) => ({ documents: { ...s.documents, [key]: doc } })),

    getValue: (key, path) => {
      const doc = get().documents[key]
      return doc ? getPath(doc.data, path) : undefined
    },

    setValue: (key, path, value) => {
      const s = get()
      const doc = s.documents[key]
      if (!doc) return
      const command: Command = { key, path, prev: getPath(doc.data, path), next: value }
      const history = [...s.history.slice(0, s.cursor + 1), command]
      set({
        documents: { ...s.documents, [key]: { ...doc, data: setPath(doc.data, path, value) } },
        history,
        cursor: history.length - 1,
      })
    },

    isDirty: (key) => {
      const doc = get().documents[key]
      return doc ? JSON.stringify(doc.data) !== JSON.stringify(doc.baseData) : false
    },

    pendingKeys: () => {
      const s = get()
      return Object.keys(s.documents).filter((k) => s.isDirty(k))
    },

    discard: (key) =>
      set((s) => {
        const doc = s.documents[key]
        if (!doc) return s
        return { documents: { ...s.documents, [key]: { ...doc, data: doc.baseData } } }
      }),

    undo: () => {
      const s = get()
      if (s.cursor < 0) return
      const cmd = s.history[s.cursor]!
      const doc = s.documents[cmd.key]
      set({
        cursor: s.cursor - 1,
        documents: doc
          ? { ...s.documents, [cmd.key]: { ...doc, data: setPath(doc.data, cmd.path, cmd.prev) } }
          : s.documents,
      })
    },

    redo: () => {
      const s = get()
      if (s.cursor >= s.history.length - 1) return
      const cmd = s.history[s.cursor + 1]!
      const doc = s.documents[cmd.key]
      set({
        cursor: s.cursor + 1,
        documents: doc
          ? { ...s.documents, [cmd.key]: { ...doc, data: setPath(doc.data, cmd.path, cmd.next) } }
          : s.documents,
      })
    },

    canUndo: () => get().cursor >= 0,
    canRedo: () => get().cursor < get().history.length - 1,

    registerField: (blockId, def) =>
      set((s) => {
        const existing = s.fields[blockId] ?? []
        if (existing.some((f) => f.name === def.name)) return s
        return { fields: { ...s.fields, [blockId]: [...existing, def] } }
      }),

    unregisterField: (blockId, name) =>
      set((s) => ({
        fields: {
          ...s.fields,
          [blockId]: (s.fields[blockId] ?? []).filter((f) => f.name !== name),
        },
      })),

    getFields: (blockId) => get().fields[blockId] ?? [],
  }))
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @quoin/react test -- editor`
Expected: PASS (all describe blocks).

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/store/editor.ts packages/react/src/store/editor.test.ts
git commit -m "feat(react): editor store with working set, undo/redo, field registry"
```

---

### Task 4: Field context + provider

**Files:**

- Create: `packages/react/src/context/FieldContext.tsx`
- Test: `packages/react/src/context/FieldContext.test.tsx`

**Interfaces:**

- Consumes: `EditorStore` (Task 3), React.
- Produces: `QuoinFieldProvider` (props `{ mode, store, docKey, blockId, blockPath?, children }`) and `useFieldContext()` → `FieldContextValue | null`. `useField` (Task 5) consumes it.

- [ ] **Step 1: Write the failing test**

`packages/react/src/context/FieldContext.test.tsx`:

```tsx
import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { createEditorStore } from '../store/editor'
import { QuoinFieldProvider, useFieldContext } from './FieldContext'

describe('FieldContext', () => {
  it('returns null with no provider', () => {
    const { result } = renderHook(() => useFieldContext())
    expect(result.current).toBeNull()
  })

  it('exposes the provided context value', () => {
    const store = createEditorStore()
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QuoinFieldProvider mode="edit" store={store} docKey="home" blockId="b1">
        {children}
      </QuoinFieldProvider>
    )
    const { result } = renderHook(() => useFieldContext(), { wrapper })
    expect(result.current?.mode).toBe('edit')
    expect(result.current?.docKey).toBe('home')
    expect(result.current?.blockId).toBe('b1')
    expect(result.current?.blockPath).toBe('')
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @quoin/react test -- FieldContext`
Expected: FAIL — cannot find module `./FieldContext`.

- [ ] **Step 3: Implement `packages/react/src/context/FieldContext.tsx`**

```tsx
import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { EditorStore } from '../store/editor'

export interface FieldContextValue {
  mode: 'edit' | 'public'
  store: EditorStore
  docKey: string
  /** The currently rendering block instance (edit mode); '' for top-level fields. */
  blockId: string
  /** Path prefix to this block's field values within the document. */
  blockPath: string
}

const FieldContext = createContext<FieldContextValue | null>(null)

export interface QuoinFieldProviderProps {
  mode: 'edit' | 'public'
  store: EditorStore
  docKey: string
  blockId?: string
  blockPath?: string
  children: ReactNode
}

export function QuoinFieldProvider({
  mode,
  store,
  docKey,
  blockId = '',
  blockPath = '',
  children,
}: QuoinFieldProviderProps) {
  const value = useMemo<FieldContextValue>(
    () => ({ mode, store, docKey, blockId, blockPath }),
    [mode, store, docKey, blockId, blockPath],
  )
  return <FieldContext.Provider value={value}>{children}</FieldContext.Provider>
}

export function useFieldContext(): FieldContextValue | null {
  return useContext(FieldContext)
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @quoin/react test -- FieldContext`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/context/FieldContext.tsx packages/react/src/context/FieldContext.test.tsx
git commit -m "feat(react): add field context + provider"
```

---

### Task 5: The isomorphic `useField` hook

**Files:**

- Create: `packages/react/src/hooks/useField.ts`
- Test: `packages/react/src/hooks/useField.test.tsx`

**Interfaces:**

- Consumes: `useFieldContext` (Task 4), the store (Task 3), `FieldDef` (`@quoin/core`), `zustand` `useStore`.
- Produces: `useField(def: FieldInput): FieldReturn`. Public → value-shaped result; edit → result + `setValue` + `data-quoin-field`, and registers the field. Hooks are always called.

- [ ] **Step 1: Write the failing test**

`packages/react/src/hooks/useField.test.tsx`:

```tsx
import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { QuoinFieldProvider } from '../context/FieldContext'
import { createEditorStore } from '../store/editor'
import { useField } from './useField'

function editWrapper(store = createEditorStore()) {
  store.getState().open('home', {
    collection: 'home',
    data: { title: 'A', cta: { href: '/x' } },
    baseData: { title: 'A', cta: { href: '/x' } },
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QuoinFieldProvider mode="edit" store={store} docKey="home" blockId="b1">
      {children}
    </QuoinFieldProvider>
  )
  return { store, wrapper }
}

describe('useField — edit mode', () => {
  it('reads value + children for text, exposes setValue, registers the field', () => {
    const { store, wrapper } = editWrapper()
    const { result } = renderHook(() => useField({ name: 'title', type: 'text', label: 'Title' }), {
      wrapper,
    })
    expect(result.current.value).toBe('A')
    expect(result.current.children).toBe('A')
    expect(result.current['data-quoin-field']).toBeDefined()
    expect(
      store
        .getState()
        .getFields('b1')
        .map((f) => f.name),
    ).toContain('title')

    act(() => result.current.setValue!('B'))
    expect(store.getState().getValue('home', 'title')).toBe('B')
  })

  it('spreads object value for link types (href readable)', () => {
    const { wrapper } = editWrapper()
    const { result } = renderHook(() => useField({ name: 'cta', type: 'link', label: 'CTA' }), {
      wrapper,
    })
    expect((result.current as { href?: string }).href).toBe('/x')
  })
})

describe('useField — public mode', () => {
  it('returns the value with no setValue and does not register', () => {
    const store = createEditorStore()
    store
      .getState()
      .open('home', { collection: 'home', data: { title: 'Hello' }, baseData: { title: 'Hello' } })
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QuoinFieldProvider mode="public" store={store} docKey="home" blockId="b1">
        {children}
      </QuoinFieldProvider>
    )
    const { result } = renderHook(() => useField({ name: 'title', type: 'text' }), { wrapper })
    expect(result.current.value).toBe('Hello')
    expect(result.current.children).toBe('Hello')
    expect(result.current.setValue).toBeUndefined()
    expect(store.getState().getFields('b1')).toEqual([])
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @quoin/react test -- useField`
Expected: FAIL — cannot find module `./useField`.

- [ ] **Step 3: Implement `packages/react/src/hooks/useField.ts`**

```ts
import type { FieldDef } from '@quoin/core'
import { useEffect } from 'react'
import { useStore } from 'zustand'
import { useFieldContext } from '../context/FieldContext'
// A stable empty store so `useStore` is always called even without a provider.
import { createEditorStore } from '../store/editor'

export type FieldInput = FieldDef & { name: string }

export interface FieldReturn {
  value: unknown
  name: string
  children?: unknown
  setValue?: (value: unknown) => void
  'data-quoin-field'?: string
  [key: string]: unknown
}

const TEXT_TYPES = new Set(['text', 'textarea', 'richtext', 'code'])
const SPREAD_TYPES = new Set(['image', 'file', 'link', 'group'])

function shape(def: FieldInput, value: unknown): FieldReturn {
  const base: FieldReturn = { value, name: def.name }
  if (TEXT_TYPES.has(def.type)) return { ...base, children: value }
  if (value && typeof value === 'object' && SPREAD_TYPES.has(def.type)) {
    return { ...base, ...(value as Record<string, unknown>) }
  }
  return base
}

export function useField(def: FieldInput): FieldReturn {
  const ctx = useFieldContext()
  const path = ctx && ctx.blockPath ? `${ctx.blockPath}.${def.name}` : def.name

  // Always subscribe (rules-of-hooks-safe). When there's no provider, read the default.
  const value = useStore(
    // Fall back to a throwaway selector store via the context's store; when no ctx, use default.
    ctx ? ctx.store : FALLBACK_STORE,
    (s) => (ctx ? s.getValue(ctx.docKey, path) : undefined),
  )

  useEffect(() => {
    if (!ctx || ctx.mode !== 'edit') return
    ctx.store.getState().registerField(ctx.blockId, def)
    return () => ctx.store.getState().unregisterField(ctx.blockId, def.name)
  }, [ctx, def, path])

  const resolved = value ?? def.default
  const base = shape(def, resolved)

  if (!ctx || ctx.mode === 'public') return base

  return {
    ...base,
    setValue: (v: unknown) => ctx.store.getState().setValue(ctx.docKey, path, v),
    'data-quoin-field': `${ctx.docKey}:${ctx.blockId}:${def.name}`,
  }
}

const FALLBACK_STORE = createEditorStore()
```

> Hook-safety note: `useStore` and `useEffect` are always invoked. `FALLBACK_STORE` is a module-level singleton used only when there is no provider (e.g. a block rendered outside any Quoin context), keeping the hook order stable. The `import` is placed after use intentionally for readability; if the linter flags import ordering, move it to the top of the file.

- [ ] **Step 4: Move the import to the top (satisfy lint) and re-run**

Move `import { createEditorStore } from '../store/editor'` to the top with the other imports, leaving `const FALLBACK_STORE = createEditorStore()` where it is.

Run: `pnpm --filter @quoin/react test -- useField && pnpm --filter @quoin/react lint`
Expected: tests PASS; lint exits 0.

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/hooks/useField.ts packages/react/src/hooks/useField.test.tsx
git commit -m "feat(react): isomorphic useField hook (public + edit)"
```

---

### Task 6: `defineInput` registry + block types

**Files:**

- Create: `packages/react/src/inputs/defineInput.tsx`
- Create: `packages/react/src/types.ts`
- Test: `packages/react/src/inputs/defineInput.test.tsx`

**Interfaces:**

- Consumes: `FieldDef`/`BlockConfig` (`@quoin/core`), React.
- Produces: `defineInput(def)` (the React component contract refining core's `InputDef`), `createInputRegistry(inputs)` → `{ get(name), has(name) }`, and the `BlockProps<TConfig>` / `FieldValue` / `InferOptions` types.

- [ ] **Step 1: Write the failing test**

`packages/react/src/inputs/defineInput.test.tsx`:

```tsx
import { describe, expect, it } from 'vitest'
import { createInputRegistry, defineInput } from './defineInput'

const ColorInput = defineInput<string>({
  name: 'color',
  component: ({ value }) => <span>{String(value)}</span>,
  defaultValue: '#000000',
})

describe('defineInput / createInputRegistry', () => {
  it('registers and resolves a custom input by name', () => {
    const registry = createInputRegistry([ColorInput])
    expect(registry.has('color')).toBe(true)
    expect(registry.has('nope')).toBe(false)
    expect(registry.get('color')?.defaultValue).toBe('#000000')
  })

  it('keeps the input definition shape', () => {
    expect(ColorInput.name).toBe('color')
    expect(typeof ColorInput.component).toBe('function')
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @quoin/react test -- defineInput`
Expected: FAIL — cannot find module `./defineInput`.

- [ ] **Step 3: Implement `packages/react/src/types.ts`**

```ts
import type { BlockConfig, FieldDef } from '@quoin/core'

/** Map a field definition to the TS type of its stored value (common cases). */
export type FieldValue<F extends FieldDef> = F extends { type: 'number' }
  ? number
  : F extends { type: 'boolean' }
    ? boolean
    : F extends { type: 'image' | 'file' }
      ? { src: string; alt?: string; width?: number; height?: number }
      : F extends { type: 'link' }
        ? { href: string; label?: string }
        : F extends { type: 'reference'; multiple: true }
          ? string[]
          : string

/** Map a block config's `options` to a typed props object. */
export type InferOptions<TConfig extends BlockConfig> = TConfig['options'] extends infer O
  ? O extends Record<string, FieldDef>
    ? { [K in keyof O]: FieldValue<O[K]> }
    : Record<string, never>
  : Record<string, never>

/** Props a block component receives. */
export interface BlockProps<TConfig extends BlockConfig = BlockConfig> {
  options: InferOptions<TConfig>
}
```

- [ ] **Step 4: Implement `packages/react/src/inputs/defineInput.tsx`**

```tsx
import type { ReactNode } from 'react'

export interface InputComponentProps<TValue = unknown> {
  value: TValue
  onChange: (value: TValue) => void
  field: { name: string; label?: string; required?: boolean }
  error?: string
}

export interface InputDefinition<TValue = unknown> {
  name: string
  component: (props: InputComponentProps<TValue>) => ReactNode
  defaultValue?: TValue
  listCell?: (value: TValue) => ReactNode
}

/** Define a custom input usable in any collection field or block field. */
export function defineInput<TValue = unknown>(
  def: InputDefinition<TValue>,
): InputDefinition<TValue> {
  return def
}

export interface InputRegistry {
  get: (name: string) => InputDefinition | undefined
  has: (name: string) => boolean
}

export function createInputRegistry(inputs: InputDefinition[]): InputRegistry {
  const map = new Map(inputs.map((i) => [i.name, i]))
  return {
    get: (name) => map.get(name),
    has: (name) => map.has(name),
  }
}
```

- [ ] **Step 5: Run to verify it passes**

Run: `pnpm --filter @quoin/react test -- defineInput`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/react/src/inputs/defineInput.tsx packages/react/src/types.ts packages/react/src/inputs/defineInput.test.tsx
git commit -m "feat(react): defineInput registry + block prop types"
```

---

### Task 7: Public API barrel + full verification

**Files:**

- Modify: `packages/react/src/index.ts`

**Interfaces:**

- Consumes: every module above.
- Produces: the public `@quoin/react` surface.

- [ ] **Step 1: Write `packages/react/src/index.ts`**

```ts
export { createEditorStore } from './store/editor'
export type { EditorState, EditorStore, DocState, FieldInput } from './store/editor'

export { QuoinFieldProvider, useFieldContext } from './context/FieldContext'
export type { FieldContextValue, QuoinFieldProviderProps } from './context/FieldContext'

export { useField } from './hooks/useField'
export type { FieldReturn } from './hooks/useField'

export { defineInput, createInputRegistry } from './inputs/defineInput'
export type { InputDefinition, InputComponentProps, InputRegistry } from './inputs/defineInput'

export type { BlockProps, FieldValue, InferOptions } from './types'
```

> Note: `FieldInput` is exported from `./store/editor` (the canonical definition). `useField.ts` re-declares the same shape locally; if the duplicate-type lint/knip complains, import `FieldInput` from `../store/editor` in `useField.ts` instead of re-declaring, and drop the local definition.

- [ ] **Step 2: Run the full package gate**

Run: `pnpm --filter @quoin/react test && pnpm --filter @quoin/react build && pnpm --filter @quoin/react typecheck && pnpm --filter @quoin/react lint`
Expected: tests pass; `dist/index.js` + `dist/index.d.ts` produced; typecheck + lint exit 0.

- [ ] **Step 3: Run the workspace check**

Run: `pnpm check`
Expected: PASS across the workspace. If Knip flags `FieldValue`/`InferOptions` as unused, confirm they're re-exported from `index.ts` (entry exports aren't reported).

- [ ] **Step 4: Add a changeset and commit**

```bash
pnpm changeset   # @quoin/react minor; summary: "runtime core: editor store, field context, useField, defineInput, block types"
git add packages/react/src/index.ts .changeset
git commit -m "feat(react): expose runtime core public API"
```

---

## Self-Review

**Spec coverage:**

- `useField` isomorphic (value on public; value + edit props + sidebar registration in edit) (§4.3, §4.4) → Tasks 4, 5. ✓
- Editor store: Zustand+Immer, multi-document **working set**, command-pattern **undo/redo**, **field registry** for the sidebar (§5, §6.2) → Task 3. ✓
- `defineInput` (custom input contract, lean shape `{ name, component, defaultValue, listCell }`) (§6.1) → Task 6. ✓
- `BlockProps<typeof config>` typing (§4.2) → Task 6 (`BlockProps`/`InferOptions`/`FieldValue`). ✓
- React 19 + Compiler: React 19 peer; compiler applied at app build (documented), correctly not wired in the library. ✓
- Consumes `@quoin/core` (`FieldDef`, `BlockConfig`, `DocumentData`) → Tasks 3, 5, 6. ✓
- **Deferred (with reason):** iframe canvas host, `use-editable`/Tiptap in-place contentEditable, dnd-kit reorder — the DOM/browser-bound canvas, its own next plan (browser-mode tested). `useField` here returns `value`/`setValue`/`data-quoin-field`; the canvas adds the `ref`/`onInput` wiring.

**Placeholder scan:** No TBD/TODO. Two explanatory notes (Task 5 import ordering; Task 7 `FieldInput` dedupe) resolve to concrete actions.

**Type/name consistency:** `FieldInput` (`FieldDef & { name }`) is defined in `store/editor.ts` and re-declared identically in `useField.ts` (Task 7 note flags the dedupe). `EditorStore` flows from Task 3 into the context (Task 4) and hook (Task 5). `FieldContextValue.mode`/`store`/`docKey`/`blockId`/`blockPath` are produced in Task 4 and consumed verbatim in Task 5. Store method names (`getValue`/`setValue`/`registerField`/`unregisterField`/`getFields`/`undo`/`redo`) match across Tasks 3, 5. `BlockProps`/`InferOptions`/`FieldValue` (Task 6) consume `BlockConfig`/`FieldDef` from `@quoin/core` as defined in the core plan.
