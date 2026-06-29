# @quoin/react In-Place Text Editing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make plain-text fields editable **in place** in the canvas: in edit mode, a block author's `<h1 {...headline}/>` (where `headline = useField({ type: 'text' })`) becomes a contentEditable element that writes edits back through the store; on the public site / non-edit contexts it stays a plain rendered value. Achieved by integrating `use-editable` into `useField` via an always-called, `disabled`-gated `useInlineEditable` hook.

**Architecture:** A new `useInlineEditable(active, onChange)` hook always calls `useRef` + `use-editable`'s `useEditable(ref, onChange, { disabled: !active })` (so hooks are unconditional) and returns a `ref`. `useField` computes `active = editMode && isInlineTextType`, always calls `useInlineEditable`, and — only for inline-text fields in edit mode — merges the `ref` into its return. Because React 19 treats `ref` as a normal prop, `<h1 {...headline}/>` attaches the ref with no `forwardRef`. Public/SSR renders never activate editing (effects don't run during SSR; `disabled` otherwise).

**Tech Stack:** React 19, `use-editable`, the existing `@quoin/react` runtime (`useField`, store, `QuoinFieldProvider`), Vitest 3 + `@testing-library/react` + jsdom (jest-dom matchers already wired).

**Spec:** `docs/superpowers/specs/2026-06-23-git-cms-visual-editor-design.md` (§4.3 `useField` behavior, §5/§5.1 in-place editing).

## Global Constraints

- **Package:** `@quoin/react` (modifies the runtime). New file `src/hooks/useInlineEditable.ts`; modifies `src/hooks/useField.ts`. ESM, React 19 peer.
- **Inline-text field types:** `text`, `textarea`, `code` (these get contentEditable). `richtext` is **out of scope** — handled by the Tiptap plan. Non-text types (`image`, `select`, `link`, …) are unaffected.
- **Hooks are unconditional.** `useInlineEditable` always calls `useRef` + `useEditable`; `useField` always calls `useInlineEditable`. Behavior is gated by the `active`/`disabled` flag and by _what is returned_, never by _which hooks are called_.
- **Public/edit isomorphism preserved.** Public (no provider) or non-edit mode: `useField` returns the value-shaped result with **no `ref`, no contentEditable** — exactly as today. Only edit mode + inline-text adds the `ref`.
- **Don't break existing `useField` behavior.** All current `useField` tests (value/children/setValue/`data-quoin-field`, link spread, registration, no-thrash stability, no-provider) must still pass unchanged.
- **`use-editable` + React 19 contingency:** if `use-editable` is peer-incompatible or non-functional with React 19, see Task 2's fallback (a minimal raw-contentEditable implementation behind the _same_ `useInlineEditable` interface) so Task 3 is unaffected. Report which path was taken.
- **Test scope (jsdom):** assert the observable wiring — edit+text returns a `ref`; the spread element becomes contentEditable; an `input` event updates the store; public/non-text do not. **Real keystroke/caret behavior is browser/manual** (jsdom's selection/range support is partial); if jsdom can't reflect `contentEditable`, narrow to asserting the `ref` is returned/attached and the active-vs-inactive difference, and say so in the report — never weaken to a vacuous assertion.
- **Commits:** Conventional Commits.

## File structure

```
packages/react/src/hooks/
  useInlineEditable.ts        (new) always-called, disabled-gated contentEditable wiring
  useInlineEditable.test.tsx  (new)
  useField.ts                 (modified) integrate useInlineEditable for inline-text edit
  useField.test.tsx           (modified) add in-place editing cases
```

---

### Task 1: Add `use-editable` dependency

**Files:**

- Modify: `packages/react/package.json`

**Interfaces:**

- Produces: `use-editable` available under `@quoin/react`.

- [ ] **Step 1: Add to `packages/react/package.json` `dependencies`**

```json
"use-editable": "^2.3.3"
```

(Keep existing `@quoin/core`, `immer`, `zustand`, `@dnd-kit/*`.)

- [ ] **Step 2: Install**

Run: `pnpm install`
Expected: `use-editable` resolves.

> If `pnpm install` reports a **React 19 peer conflict** for `use-editable`, do not force-resolve. Note it in the report and proceed — Task 2 has a React-19-native fallback that does not need the package; in that case you will remove this dependency in Task 2 and report the switch. (Try with the package first.)

- [ ] **Step 3: Commit**

```bash
git add packages/react/package.json pnpm-lock.yaml
git commit -m "chore(react): add use-editable for in-place text editing"
```

---

### Task 2: `useInlineEditable` hook

**Files:**

- Create: `packages/react/src/hooks/useInlineEditable.ts`
- Test: `packages/react/src/hooks/useInlineEditable.test.tsx`

**Interfaces:**

- Consumes: `use-editable` (`useEditable`), React `useRef`.
- Produces: `useInlineEditable(active: boolean, onChange: (text: string) => void): { ref: RefObject<HTMLElement | null> }`. Always calls its hooks; when `active`, the attached element becomes contentEditable and `onChange` fires with the element's text on edits; when not `active`, the element is not editable.

- [ ] **Step 1: Write the failing test**

`packages/react/src/hooks/useInlineEditable.test.tsx`:

```tsx
import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useInlineEditable } from './useInlineEditable'

function Harness({ active, onChange }: { active: boolean; onChange: (t: string) => void }) {
  const { ref } = useInlineEditable(active, onChange)
  return (
    <p ref={ref} data-testid="t">
      hello
    </p>
  )
}

describe('useInlineEditable', () => {
  it('makes the element contentEditable when active and reports edits', () => {
    const onChange = vi.fn()
    const { getByTestId } = render(<Harness active onChange={onChange} />)
    const el = getByTestId('t')
    expect(el.getAttribute('contenteditable')).toBeTruthy()

    // simulate an edit: change text content + fire input
    el.textContent = 'world'
    fireEvent.input(el)
    expect(onChange).toHaveBeenCalledWith('world')
  })

  it('does not make the element editable when inactive', () => {
    const onChange = vi.fn()
    const { getByTestId } = render(<Harness active={false} onChange={onChange} />)
    const el = getByTestId('t')
    expect(el.getAttribute('contenteditable')).toBeFalsy()
    el.textContent = 'world'
    fireEvent.input(el)
    expect(onChange).not.toHaveBeenCalled()
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @quoin/react test -- useInlineEditable`
Expected: FAIL — cannot find module `./useInlineEditable`.

- [ ] **Step 3: Implement `packages/react/src/hooks/useInlineEditable.ts`**

```ts
import { useRef, type RefObject } from 'react'
import { useEditable } from 'use-editable'

export interface InlineEditable {
  ref: RefObject<HTMLElement | null>
}

/**
 * contentEditable wiring for a single inline-text element.
 * Always calls its hooks; editing is gated by `active` (so callers stay
 * rules-of-hooks-safe). When active, the attached element becomes editable
 * and `onChange` fires with its text on each edit.
 */
export function useInlineEditable(
  active: boolean,
  onChange: (text: string) => void,
): InlineEditable {
  const ref = useRef<HTMLElement | null>(null)
  useEditable(ref, (text) => onChange(text), { disabled: !active })
  return { ref }
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @quoin/react test -- useInlineEditable`
Expected: PASS.

> **jsdom contingency:** if the `contenteditable` attribute or the `input`→`onChange` path does not manifest under this jsdom version (use-editable relies on selection APIs jsdom only partially implements), narrow the test to assert (a) `useInlineEditable` returns a `ref`, and (b) the active-vs-inactive paths differ in whatever observable jsdom _does_ expose — and document the exact jsdom gap in the report. Do not assert nothing.
>
> **React-19 fallback:** if `use-editable` errors at runtime under React 19 (not just a peer warning), replace the implementation with a minimal native version behind the SAME signature: in an effect, when `active`, set `el.contentEditable = 'true'` and attach an `input` listener that calls `onChange(el.textContent ?? '')`; clean up the listener and reset `contentEditable` on deactivate/unmount; do NOT re-write the element's text from React while focused (avoid caret jump). Remove the `use-editable` dep (Task 1) and note the switch. The hook's interface and Task 3 stay identical either way.

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/hooks/useInlineEditable.ts packages/react/src/hooks/useInlineEditable.test.tsx
git commit -m "feat(react): add useInlineEditable contentEditable hook"
```

---

### Task 3: Integrate in-place editing into `useField`

**Files:**

- Modify: `packages/react/src/hooks/useField.ts`
- Modify: `packages/react/src/hooks/useField.test.tsx`

**Interfaces:**

- Consumes: `useInlineEditable` (Task 2), the existing context/store.
- Produces: `useField`, for inline-text types (`text`/`textarea`/`code`) in **edit** mode, additionally returns `ref` (the editable element ref). `FieldReturn` gains an optional `ref`. Public mode and non-text types are unchanged.

- [ ] **Step 1: Add the in-place editing test cases to `useField.test.tsx`**

Append these tests (keep all existing tests intact):

```tsx
import { fireEvent } from '@testing-library/react'

describe('useField — in-place text editing', () => {
  it('edit-mode text field exposes a ref and edits write to the store', () => {
    const store = createEditorStore()
    store.getState().open('home', {
      collection: 'home',
      data: { title: 'A' },
      baseData: { title: 'A' },
    })

    function Heading() {
      const f = useField({ name: 'title', type: 'text' })
      return <h1 {...f} />
    }
    const { container } = render(
      <QuoinFieldProvider mode="edit" store={store} docKey="home" blockId="b1">
        <Heading />
      </QuoinFieldProvider>,
    )
    const h1 = container.querySelector('h1') as HTMLElement
    expect(h1).toBeTruthy()
    expect(h1.getAttribute('contenteditable')).toBeTruthy()

    h1.textContent = 'B'
    fireEvent.input(h1)
    expect(store.getState().getValue('home', 'title')).toBe('B')
  })

  it('public-mode text field is not editable (no ref/contentEditable)', () => {
    const store = createEditorStore()
    store
      .getState()
      .open('home', { collection: 'home', data: { title: 'A' }, baseData: { title: 'A' } })

    function Heading() {
      const f = useField({ name: 'title', type: 'text' })
      return <h1 {...f} />
    }
    const { container } = render(
      <QuoinFieldProvider mode="public" store={store} docKey="home" blockId="b1">
        <Heading />
      </QuoinFieldProvider>,
    )
    const h1 = container.querySelector('h1') as HTMLElement
    expect(h1.getAttribute('contenteditable')).toBeFalsy()
  })

  it('edit-mode non-text field has no ref', () => {
    const store = createEditorStore()
    store.getState().open('home', {
      collection: 'home',
      data: { hero: { src: '/a.png' } },
      baseData: { hero: { src: '/a.png' } },
    })
    const { result } = renderHook(() => useField({ name: 'hero', type: 'image' }), {
      wrapper: ({ children }) => (
        <QuoinFieldProvider mode="edit" store={store} docKey="home" blockId="b1">
          {children}
        </QuoinFieldProvider>
      ),
    })
    expect((result.current as { ref?: unknown }).ref).toBeUndefined()
  })
})
```

> If jsdom can't reflect `contentEditable` (per Task 2's contingency), narrow the two contentEditable assertions to ref presence/absence (`edit text → ref defined`, `public text → ref undefined`) and keep the store-write assertion if the `input` path works; document the narrowing.

- [ ] **Step 2: Run to verify the new tests fail**

Run: `pnpm --filter @quoin/react test -- useField`
Expected: the new cases FAIL (no `ref` / not contentEditable yet); existing cases still pass.

- [ ] **Step 3: Modify `packages/react/src/hooks/useField.ts`**

Add the import and the inline-text set near the top:

```ts
import { useInlineEditable } from './useInlineEditable'

const INLINE_TEXT = new Set(['text', 'textarea', 'code'])
```

Add `ref` to the `FieldReturn` type:

```ts
export interface FieldReturn {
  value: unknown
  name: string
  children?: unknown
  setValue?: (value: unknown) => void
  ref?: React.RefObject<HTMLElement | null>
  'data-quoin-field'?: string
  [key: string]: unknown
}
```

In the hook body, after the existing hooks (`useFieldContext`, `useStore`, `useEffect`) and before the returns, compute `active` and call `useInlineEditable` **unconditionally**:

```ts
const isInlineText = INLINE_TEXT.has(def.type)
const active = !!ctx && ctx.mode === 'edit' && isInlineText
const { ref } = useInlineEditable(active, (text) => {
  if (ctx && ctx.mode === 'edit') ctx.store.getState().setValue(ctx.docKey, path, text)
})
```

Then adjust the return logic so the edit branch adds `ref` only for inline-text:

```ts
const resolved = value ?? def.default
const base = shape(def, resolved)

if (!ctx || ctx.mode === 'public') return base

const editProps: FieldReturn = {
  ...base,
  setValue: (v: unknown) => ctx.store.getState().setValue(ctx.docKey, path, v),
  'data-quoin-field': `${ctx.docKey}:${ctx.blockId}:${def.name}`,
}
return isInlineText ? { ...editProps, ref } : editProps
```

(Keep the existing `shape`, `path`, registration `useEffect`, and FALLBACK_STORE logic exactly as they are.)

- [ ] **Step 4: Run to verify all pass**

Run: `pnpm --filter @quoin/react test -- useField`
Expected: PASS — the three new cases plus all pre-existing `useField` tests.

- [ ] **Step 5: Run the full package suite + lint**

Run: `pnpm --filter @quoin/react test && pnpm --filter @quoin/react lint`
Expected: all green (no rules-of-hooks lint error — `useInlineEditable` is called unconditionally).

- [ ] **Step 6: Commit**

```bash
git add packages/react/src/hooks/useField.ts packages/react/src/hooks/useField.test.tsx
git commit -m "feat(react): in-place contentEditable for inline-text fields via useField"
```

---

### Task 4: Full verification + changeset

**Files:**

- Modify: none (verification) — optionally `packages/react/src/index.ts` only if exporting `useInlineEditable` (see step 1).

**Interfaces:**

- Consumes: everything above.
- Produces: a green workspace and a changeset.

- [ ] **Step 1: Decide barrel export (keep internal)**

`useInlineEditable` is an internal building block of `useField`; block authors never call it directly. Do **not** add it to `index.ts`. The public surface change is purely the new optional `ref` on `useField`'s return (already exported via `FieldReturn`). No barrel edit needed.

- [ ] **Step 2: Run the full package gate**

Run: `pnpm --filter @quoin/react test && pnpm --filter @quoin/react build && pnpm --filter @quoin/react typecheck && pnpm --filter @quoin/react lint`
Expected: all pass; `dist/index.js` + `dist/index.d.ts` produced.

- [ ] **Step 3: Run the workspace check**

Run: `pnpm check`
Expected: PASS across the workspace (build, typecheck, lint, test, format:check, knip). If Knip flags `use-editable` as unused, confirm it is imported by `useInlineEditable.ts` and that the knip `packages/*` project glob includes `.tsx`/`.ts` (it does after the canvas plan); if the React-19 fallback removed `use-editable`, ensure it's no longer in `package.json`.

- [ ] **Step 4: Add a changeset and commit**

```bash
# create .changeset/quoin-inplace-text-editing.md with frontmatter '"@quoin/react": minor'
# body: "in-place plain-text editing: contentEditable inline-text fields write through the store"
git add .changeset
git commit -m "feat(react): changeset for in-place text editing"
```

---

## Self-Review

**Spec coverage:**

- In-place editing of inline-text fields so `<h1 {...headline}/>` is editable in the canvas (§5/§5.1, §4.3 edit-mode `useField`) → Tasks 2–3. ✓
- Isomorphism preserved — public/no-provider stays a plain value, no contentEditable (§4.3) → Task 3 (public test). ✓
- Edits write through the store → undoable + working set (the `setValue` path, §6.2) → Task 3 (input → store write). ✓
- Rules-of-hooks safety with the new editing hook → `useInlineEditable` always called, `disabled`-gated (Global Constraints + Task 3). ✓
- **Deferred (stated, with reason):** Tiptap **rich text** (`richtext` field type) — its own plan: editor lifecycle, toolbar, and HTML/MDX serialization are a separate, larger integration. The sidebar editing of non-inline fields (image/select/link) is the admin plan. A dedicated `<Editable>` wrapper component (alternative to the spread) — not needed; the spread DX is the spec's.

**Placeholder scan:** No TBD/TODO. The two contingencies (jsdom contentEditable reflection; `use-editable`/React-19 incompatibility) give concrete, bounded fallbacks behind the same interface and require the implementer to report which path was taken — they do not pre-weaken assertions.

**Type/name consistency:** `useInlineEditable(active, onChange): { ref }` (Task 2) is consumed verbatim by `useField` (Task 3). `FieldReturn` gains an optional `ref: RefObject<HTMLElement | null>` consistent with what `useInlineEditable` returns and with React 19 ref-as-prop spreading. `INLINE_TEXT` (`text`/`textarea`/`code`) excludes `richtext` (deferred) and matches the `shape()` text-types set already in `useField` for `children` (note: `richtext` currently also gets `children` via the existing `TEXT_TYPES` set — that is unchanged and correct; only the `ref`/contentEditable is restricted to `INLINE_TEXT`). The store write path (`ctx.store.getState().setValue(ctx.docKey, path, text)`) matches `useField`'s existing `setValue` wiring exactly.
