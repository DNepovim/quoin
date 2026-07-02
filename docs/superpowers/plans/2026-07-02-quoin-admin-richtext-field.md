# Quoin Admin — Richtext Field Input Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `richtext` collection fields editable in the document form by wiring `@quoin/react`'s existing Tiptap `RichTextEditor` in as a built-in input — replacing the current "unsupported field type" placeholder.

**Architecture:** Add one built-in input, `RichTextInput`, that adapts the form's `BuiltinInputProps` (`{value, onChange, def, error}`) to `@quoin/react`'s `RichTextEditor` (`{value: string, onChange: (html) => void, fieldId?}`). Register it under the `richtext` key in `BUILTIN_INPUTS`, so the existing `resolveInput`/`Field`/`DocumentForm` pipeline renders it automatically and edits flow to the editor store as an HTML string (which the store, validation, and Publish already handle as a plain string). Tiptap is unreliable in jsdom, so admin tests boundary-mock `@quoin/react`'s `RichTextEditor` — we verify OUR wiring, not ProseMirror.

**Tech Stack:** React 19, `@quoin/react` (`RichTextEditor`), `@quoin/core` (field types), Vitest 3 + jsdom + Testing Library 16, tsup, Tailwind v4.

## Global Constraints

- **ESM-only**; `verbatimModuleSyntax` on — split `import type`/`export type` from value imports/exports exactly. (The type-only `import type { BuiltinInputProps }` from `./builtins` into `RichTextInput` is erased at runtime, so builtins ↔ RichTextInput is a type-only cycle, not a runtime one.)
- **`noUncheckedIndexedAccess`** on.
- **React 19**: hooks unconditional & top-level. In jsdom tests use Testing Library `fireEvent`.
- **Tiptap in jsdom:** never render the real `RichTextEditor` in admin tests. Boundary-mock `@quoin/react`'s `RichTextEditor` (a controllable `<textarea>` fake). Real editing is browser/manual — mirror the existing `packages/react/src/richtext/RichTextEditor.test.tsx` strategy.
- **TDD**: failing test first, watch it fail, implement minimally, watch it pass, commit. Each task ends green (test + typecheck + lint).
- **Conventional Commits**; **Changesets** (one `@quoin/admin` minor).
- Richtext values are HTML **strings** — the editor store, `validateField`, `serializeDocument`, and Publish already treat them as strings; no store/serialize/publish changes are needed.

---

## File Structure

New:

- `packages/admin/src/form/inputs/RichTextInput.tsx` — the built-in richtext input.
- `packages/admin/src/form/inputs/RichTextInput.test.tsx` — unit test (mocks `RichTextEditor`).
- `packages/admin/src/form/Field.richtext.test.tsx` — Field-level integration test (mocks `RichTextEditor`).

Modified:

- `packages/admin/src/form/inputs/builtins.tsx` — register `richtext: RichTextInput` in `BUILTIN_INPUTS` (Task 2).
- `packages/admin/src/form/inputs/builtins.test.tsx` — add `richtext` to the registered-types assertion (Task 2).
- `packages/admin/src/form/resolveInput.test.ts` — assert `richtext` resolves to the built-in (Task 2).
- `packages/admin/src/index.ts` — export `RichTextInput` (Task 3).

---

### Task 1: `RichTextInput` built-in

**Files:**

- Create: `packages/admin/src/form/inputs/RichTextInput.tsx`
- Test: `packages/admin/src/form/inputs/RichTextInput.test.tsx`

**Interfaces:**

- Consumes: `RichTextEditor` (value) from `@quoin/react`; `BuiltinInputProps` (type) from `./builtins`.
- Produces: `function RichTextInput(props: BuiltinInputProps): ReactNode` — renders `<RichTextEditor value={string} onChange={onChange} fieldId={def.name} />`, coercing a non-string `value` to `''`.

- [ ] **Step 1: Write the failing test**

`RichTextInput` only uses `RichTextEditor` from `@quoin/react`, so a minimal mock (no `importOriginal`) is enough here — it avoids evaluating real Tiptap entirely.

```tsx
// packages/admin/src/form/inputs/RichTextInput.test.tsx
import type { FieldInput } from '@quoin/react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RichTextInput } from './RichTextInput'

vi.mock('@quoin/react', () => ({
  RichTextEditor: ({
    value,
    onChange,
    fieldId,
  }: {
    value: string
    onChange: (html: string) => void
    fieldId?: string
  }) => (
    <textarea
      data-testid="richtext"
      data-field-id={fieldId}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}))

afterEach(cleanup)

const def: FieldInput = { name: 'body', type: 'richtext', label: 'Body' }

describe('RichTextInput', () => {
  it('renders the editor with the string value and the field id', () => {
    render(<RichTextInput value="<p>hi</p>" onChange={() => {}} def={def} />)
    const el = screen.getByTestId('richtext')
    expect(el).toHaveValue('<p>hi</p>')
    expect(el).toHaveAttribute('data-field-id', 'body')
  })

  it('coerces a non-string value to an empty string', () => {
    render(<RichTextInput value={undefined} onChange={() => {}} def={def} />)
    expect(screen.getByTestId('richtext')).toHaveValue('')
  })

  it('forwards editor changes to onChange', () => {
    const onChange = vi.fn()
    render(<RichTextInput value="" onChange={onChange} def={def} />)
    fireEvent.change(screen.getByTestId('richtext'), { target: { value: '<p>new</p>' } })
    expect(onChange).toHaveBeenCalledWith('<p>new</p>')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- RichTextInput`
Expected: FAIL — `Failed to resolve import './RichTextInput'`.

- [ ] **Step 3: Implement**

```tsx
// packages/admin/src/form/inputs/RichTextInput.tsx
import { RichTextEditor } from '@quoin/react'
import type { ReactNode } from 'react'
import type { BuiltinInputProps } from './builtins'

export function RichTextInput({ value, onChange, def }: BuiltinInputProps): ReactNode {
  return (
    <RichTextEditor
      value={typeof value === 'string' ? value : ''}
      onChange={onChange}
      fieldId={def.name}
    />
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- RichTextInput`
Expected: PASS (renders value + fieldId; coerces non-string; forwards changes).

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/form/inputs/RichTextInput.tsx packages/admin/src/form/inputs/RichTextInput.test.tsx
git commit -m "feat(admin): add RichTextInput wrapping the Tiptap editor"
```

---

### Task 2: Register `richtext` + prove the wired path

**Files:**

- Modify: `packages/admin/src/form/inputs/builtins.tsx`
- Modify: `packages/admin/src/form/inputs/builtins.test.tsx`
- Modify: `packages/admin/src/form/resolveInput.test.ts`
- Create: `packages/admin/src/form/Field.richtext.test.tsx`

**Interfaces:**

- Consumes: `RichTextInput` (Task 1); `BUILTIN_INPUTS` (`./inputs/builtins`); `Field` (`./Field`); `createEditorStore` from `@quoin/react`; `AdminStoreProvider` (`../store/AdminStoreContext`).
- Produces: `BUILTIN_INPUTS.richtext === RichTextInput`, so `resolveInput({type:'richtext'})` → `{kind:'builtin', component: RichTextInput}` and `Field` renders the editor for a `richtext` field.

- [ ] **Step 1: Write the failing tests / update the assertions**

(a) In `packages/admin/src/form/inputs/builtins.test.tsx`, update the registered-types assertion to include `richtext`:

```tsx
expect(Object.keys(BUILTIN_INPUTS).sort()).toEqual(
  ['boolean', 'date', 'number', 'richtext', 'select', 'text', 'textarea'].sort(),
)
```

(b) In `packages/admin/src/form/resolveInput.test.ts`, add an import of `RichTextInput` and a new assertion (alongside the existing ones):

```ts
import { RichTextInput, TextInput } from './inputs/builtins'
```

Wait — `RichTextInput` is defined in `./inputs/RichTextInput`, not re-exported from `./inputs/builtins`. Import it from its own module and keep the existing `TextInput` import from `./inputs/builtins`:

```ts
import { TextInput } from './inputs/builtins'
import { RichTextInput } from './inputs/RichTextInput'
```

Add the assertion:

```ts
it('resolves richtext to the built-in editor input', () => {
  const result = resolveInput({ type: 'richtext' } as FieldDef)
  expect(result).toEqual({ kind: 'builtin', component: RichTextInput })
})
```

(c) Create `packages/admin/src/form/Field.richtext.test.tsx` — the integration proof. `Field` needs the real editor store, so this mock uses `importOriginal` and replaces only `RichTextEditor`:

```tsx
// packages/admin/src/form/Field.richtext.test.tsx
import type { FieldDef } from '@quoin/core'
import { createEditorStore } from '@quoin/react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdminStoreProvider } from '../store/AdminStoreContext'
import { Field } from './Field'

vi.mock('@quoin/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@quoin/react')>()
  return {
    ...actual,
    RichTextEditor: ({
      value,
      onChange,
      fieldId,
    }: {
      value: string
      onChange: (html: string) => void
      fieldId?: string
    }) => (
      <textarea
        data-testid="richtext"
        data-field-id={fieldId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    ),
  }
})

afterEach(cleanup)

describe('Field (richtext)', () => {
  it('renders the richtext editor and routes edits to the store', () => {
    const store = createEditorStore()
    store.getState().open('home', {
      collection: 'home',
      data: { body: '<p>hi</p>' },
      baseData: { body: '<p>hi</p>' },
    })

    render(
      <AdminStoreProvider store={store}>
        <Field name="body" def={{ type: 'richtext', label: 'Body' } as FieldDef} docKey="home" />
      </AdminStoreProvider>,
    )

    const el = screen.getByTestId('richtext')
    expect(el).toHaveValue('<p>hi</p>')
    expect(el).toHaveAttribute('data-field-id', 'body')

    fireEvent.change(el, { target: { value: '<p>edited</p>' } })
    expect(store.getState().getValue('home', 'body')).toBe('<p>edited</p>')
  })
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm --filter @quoin/admin test -- builtins resolveInput Field.richtext`
Expected: FAIL — `builtins` key-set assertion fails (no `richtext`), `resolveInput` richtext case returns `undefined`, and `Field.richtext` finds the "Unsupported field type" placeholder instead of the editor.

- [ ] **Step 3: Register the input**

In `packages/admin/src/form/inputs/builtins.tsx`, add the import at the top (with the other imports) and the map entry:

```tsx
import { RichTextInput } from './RichTextInput'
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
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm --filter @quoin/admin test -- builtins resolveInput Field.richtext`
Expected: PASS (registered-types includes `richtext`; `richtext` resolves to the built-in; `Field` renders the editor and edits reach the store).

- [ ] **Step 5: Full suite, typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: all pass (the existing `builtins`/`resolveInput`/`Field` tests remain green — no test renders the real Tiptap editor).

```bash
git add packages/admin/src/form/inputs/builtins.tsx packages/admin/src/form/inputs/builtins.test.tsx packages/admin/src/form/resolveInput.test.ts packages/admin/src/form/Field.richtext.test.tsx
git commit -m "feat(admin): render richtext fields with the Tiptap editor"
```

---

### Task 3: Barrel + full verification + changeset

**Files:**

- Modify: `packages/admin/src/index.ts`

**Interfaces:**

- Produces: public export of `RichTextInput`.

- [ ] **Step 1: Append to `packages/admin/src/index.ts`** (keep existing exports)

The existing built-in inputs are exported from `./form/inputs/builtins`. Add `RichTextInput` from its own module:

```ts
export { RichTextInput } from './form/inputs/RichTextInput'
```

- [ ] **Step 2: Run the full package gate**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin build && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: all pass; `dist/index.js` + `dist/index.d.ts` + `dist/admin.css` produced.

- [ ] **Step 3: Run the workspace check (incl. frozen-lockfile sanity)**

Run: `pnpm check`
Expected: PASS across the workspace. Then run `pnpm install --frozen-lockfile` and confirm exit 0 (no dependency changes this slice). If Knip flags `RichTextInput` as unused, confirm it's re-exported from `index.ts`.

- [ ] **Step 4: Add a changeset and commit**

```bash
# .changeset/quoin-admin-richtext-field.md → '"@quoin/admin": minor'
# body: "admin: richtext collection fields now render the Tiptap editor in the document form (via @quoin/react's RichTextEditor), storing HTML; adds the RichTextInput built-in"
git add packages/admin/src/index.ts .changeset
git commit -m "feat(admin): expose RichTextInput"
```

---

## Self-Review

**1. Spec coverage (§6.1 shared input registry):**

- `richtext` is a baseline input type; it now resolves to a real editor in both the document form and (already) the block canvas — the "one registry everywhere" intent (Tasks 1, 2). ✓
- The editor is `@quoin/react`'s `RichTextEditor` (Tiptap, headless), stored as HTML string (§5.1 richtext row). ✓
- No store/serialize/publish changes: richtext value is a string, already handled end-to-end (validated in the prior slices' round-trips). ✓

**2. Placeholder scan:** No TBD/TODO. The prior "unsupported field type" fallback in `Field` remains for the field types still deferred (`blocks`, media, `link`, `reference`, `color`, `list`, `group`, `code`, `json`, `multiselect`) — `richtext` is simply removed from that set by being registered.

**3. Type/name consistency:** `RichTextInput` matches `BuiltinInputComponent` (`(props: BuiltinInputProps) => ReactNode`), so it slots into `BUILTIN_INPUTS` and flows through `resolveInput` → `Field` unchanged. `RichTextEditor`'s `onChange: (html: string) => void` accepts `BuiltinInputProps.onChange` (`(value: unknown) => void`) by parameter contravariance (a handler taking `unknown` is assignable where one taking `string` is expected). `fieldId={def.name}` uses the `FieldInput.name` already carried in `BuiltinInputProps.def`.

**Deferred (explicit, each a later slice):**

- **`blocks` field type** — the full visual block canvas (block registry, dnd, per-block field sidebar, iframe host) is the larger centerpiece slice; `richtext` is the smaller first step.
- **`code` field type** (a monospace editor) and the remaining non-scalar types (media/`link`/`reference`/`color`/`list`/`group`/`json`/`multiselect`) — still render the "unsupported" placeholder.
- **Richtext toolbar / formatting UI, image embeds, and change-coalescing/debounce** — this slice ships the StarterKit editor as-is (one store command per update, consistent with the canvas). A formatting toolbar and debounced writes are refinements.
- **Sanitization of stored HTML** on the public render path is a `@quoin/react`/site concern, not introduced here.
