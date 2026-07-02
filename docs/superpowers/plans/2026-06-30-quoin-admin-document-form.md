# Quoin Admin — Document Form (slice 1: scalar fields) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the admin `SingleDocumentView` placeholder into a real, editable document form: collection fields render as inputs resolved from a registry, bound to the `@quoin/react` editor store, with live per-field validation.

**Architecture:** A small `@quoin/admin` form layer composed of (1) built-in input components for the baseline scalar field types, keyed by field `type`; (2) a resolver that maps a `FieldDef` to either a built-in or a registered custom input; (3) a `validateField` helper over `@quoin/core`'s `buildFieldSchema`; (4) a `Field` component that reads/writes a single field value through the already-merged Zustand editor store (the working-set source of truth, §6.2) and surfaces validation/`showIf`; (5) a `DocumentForm` that seeds a document into the store and renders one `Field` per collection field; and (6) an admin-level store context so views can reach the one editor store. `SingleDocumentView` is wired to render a `DocumentForm`.

**Tech Stack:** React 19, `@quoin/react` (editor store, input contract, `QuoinFieldProvider`), `@quoin/core` (field defs, `buildFieldSchema`), `zustand` (`useStore` subscription), Vitest 3 + jsdom + Testing Library 16, tsup, Tailwind v4.

## Global Constraints

- **ESM-only**; `verbatimModuleSyntax` on — split `import type`/`export type` from value imports/exports exactly.
- **`noUncheckedIndexedAccess`** on — every `Record`/array index yields `T | undefined`; guard before use.
- **React 19**: hooks unconditional & top-level; callback refs are plain props. In jsdom tests use Testing Library `fireEvent` (native `.click()`/`.change()` do not flush React 19 state).
- **TDD**: write the failing test first, watch it fail, implement minimally, watch it pass, commit. Each task ends green (test + typecheck + lint).
- **Conventional Commits**; **Changesets** for versioning (one changeset for the slice).
- **No new third-party UI deps**: built-in inputs are plain HTML controls styled with the existing `cn()` + Strelka token classes (`border-border`, `bg-card`, `text-foreground`, `text-destructive`, `text-muted`, `font-mono`). shadcn/react-hook-form integration is explicitly **not** in this slice (see Self-Review).
- **Dark mode never themes the canvas** — N/A here (form chrome only), but never add `.dark` styling that leaks to rendered site content.
- The editor store is the **single source of truth** for document field values; the form binds inputs directly to it (controlled value from `getValue`, change → `setValue`).

---

## File Structure

New, all under `packages/admin/src/`:

- `form/inputs/builtins.tsx` — built-in input components (`TextInput`, `TextareaInput`, `NumberInput`, `BooleanInput`, `SelectInput`, `DateInput`) + `BUILTIN_INPUTS` map (keyed by field `type`) + the `BuiltinInputProps`/`BuiltinInputComponent` types.
- `form/resolveInput.ts` — `resolveInput(def, registry?)` → discriminated `ResolvedInput` (built-in vs custom vs unsupported).
- `form/validateField.ts` — `validateField(def, value)` → first error message or `undefined`.
- `store/AdminStoreContext.tsx` — `AdminStoreProvider` + `useEditorStore()` (provides the one `EditorStore`).
- `form/Field.tsx` — `Field` (store-bound single field: label, resolved input, validation, `showIf`).
- `form/DocumentForm.tsx` — `DocumentForm` (seed doc into store + render a `Field` per collection field).

Modified:

- `packages/admin/package.json` — add `@quoin/react` + `zustand` deps (Task 1).
- `packages/admin/src/views/views.tsx` — `SingleDocumentView` renders `DocumentForm` (Task 8).
- `packages/admin/src/views/ViewRouter.test.tsx` — wrap renders in `AdminStoreProvider` (Task 8).
- `packages/admin/src/AdminApp.tsx` — wrap shell in `AdminStoreProvider` (Task 8).
- `packages/admin/src/index.ts` — export the public form API (Task 9).

---

### Task 1: Add `@quoin/react` + `zustand` dependencies

**Files:**

- Modify: `packages/admin/package.json`

**Interfaces:**

- Produces: `@quoin/admin` can import `@quoin/react` (editor store, input contract, provider) and `zustand` (`useStore`).

- [ ] **Step 1: Add the two dependencies**

In `packages/admin/package.json`, add to `"dependencies"` (keep the existing entries; alphabetical):

```jsonc
"dependencies": {
  "@quoin/core": "workspace:*",
  "@quoin/react": "workspace:*",
  "clsx": "^2.1.1",
  "lucide-react": "^0.460.0",
  "motion": "^12.0.0",
  "tailwind-merge": "^2.5.0",
  "zustand": "^5.0.0"
}
```

- [ ] **Step 2: Install and regenerate the lockfile**

Run: `pnpm install`
Expected: exits 0; `pnpm-lock.yaml` updated to list `@quoin/react` + `zustand` under `packages/admin`.

- [ ] **Step 3: Verify the lockfile is committable (the recurring guard)**

Run: `pnpm install --frozen-lockfile`
Expected: exits 0 (the committed lockfile matches `package.json`). If this fails, the lockfile wasn't regenerated in Step 2 — fix before committing. This is the exact miss that broke the admin-shell branch.

- [ ] **Step 4: Commit**

```bash
git add packages/admin/package.json pnpm-lock.yaml
git commit -m "chore(admin): depend on @quoin/react and zustand for document forms"
```

---

### Task 2: Built-in input components + registry

**Files:**

- Create: `packages/admin/src/form/inputs/builtins.tsx`
- Test: `packages/admin/src/form/inputs/builtins.test.tsx`

**Interfaces:**

- Consumes: `InputComponentProps` is **not** used here (built-ins take the richer `BuiltinInputProps`, which carries the full field def so option-bearing inputs work). `FieldInput` (`= FieldDef & { name: string }`) from `@quoin/react`.
- Produces:
  - `interface BuiltinInputProps { value: unknown; onChange: (value: unknown) => void; def: FieldInput; error?: string }`
  - `type BuiltinInputComponent = (props: BuiltinInputProps) => ReactNode`
  - components `TextInput`, `TextareaInput`, `NumberInput`, `BooleanInput`, `SelectInput`, `DateInput`
  - `const BUILTIN_INPUTS: Record<string, BuiltinInputComponent>` keyed by field `type` (`text`, `textarea`, `number`, `boolean`, `select`, `date`)

- [ ] **Step 1: Write the failing test**

```tsx
// packages/admin/src/form/inputs/builtins.test.tsx
import type { FieldInput } from '@quoin/react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BooleanInput, BUILTIN_INPUTS, NumberInput, SelectInput, TextInput } from './builtins'

afterEach(cleanup)

const textDef: FieldInput = { name: 'title', type: 'text', label: 'Title' }
const numberDef: FieldInput = { name: 'count', type: 'number', label: 'Count' }
const boolDef: FieldInput = { name: 'draft', type: 'boolean', label: 'Draft' }
const selectDef: FieldInput = {
  name: 'status',
  type: 'select',
  label: 'Status',
  options: ['open', { value: 'closed', label: 'Closed' }],
}

describe('BUILTIN_INPUTS', () => {
  it('registers the baseline scalar types', () => {
    expect(Object.keys(BUILTIN_INPUTS).sort()).toEqual(
      ['boolean', 'date', 'number', 'select', 'text', 'textarea'].sort(),
    )
  })
})

describe('TextInput', () => {
  it('renders the value and emits string changes', () => {
    const onChange = vi.fn()
    render(<TextInput value="hello" onChange={onChange} def={textDef} />)
    const input = screen.getByRole('textbox')
    expect(input).toHaveValue('hello')
    fireEvent.change(input, { target: { value: 'world' } })
    expect(onChange).toHaveBeenCalledWith('world')
  })
})

describe('NumberInput', () => {
  it('emits a number, and undefined when cleared', () => {
    const onChange = vi.fn()
    render(<NumberInput value={3} onChange={onChange} def={numberDef} />)
    const input = screen.getByRole('spinbutton')
    expect(input).toHaveValue(3)
    fireEvent.change(input, { target: { value: '7' } })
    expect(onChange).toHaveBeenCalledWith(7)
    fireEvent.change(input, { target: { value: '' } })
    expect(onChange).toHaveBeenLastCalledWith(undefined)
  })
})

describe('BooleanInput', () => {
  it('emits the checked state', () => {
    const onChange = vi.fn()
    render(<BooleanInput value={false} onChange={onChange} def={boolDef} />)
    const box = screen.getByRole('checkbox')
    expect(box).not.toBeChecked()
    fireEvent.click(box)
    expect(onChange).toHaveBeenCalledWith(true)
  })
})

describe('SelectInput', () => {
  it('renders options (string + {value,label}) and emits the chosen value', () => {
    const onChange = vi.fn()
    render(<SelectInput value="open" onChange={onChange} def={selectDef} />)
    const select = screen.getByRole('combobox')
    expect(screen.getByRole('option', { name: 'Closed' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'open' })).toBeInTheDocument()
    fireEvent.change(select, { target: { value: 'closed' } })
    expect(onChange).toHaveBeenCalledWith('closed')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- builtins`
Expected: FAIL — `Failed to resolve import './builtins'`.

- [ ] **Step 3: Implement the built-in inputs**

```tsx
// packages/admin/src/form/inputs/builtins.tsx
import type { FieldInput } from '@quoin/react'
import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export interface BuiltinInputProps {
  value: unknown
  onChange: (value: unknown) => void
  def: FieldInput
  error?: string
}

export type BuiltinInputComponent = (props: BuiltinInputProps) => ReactNode

const CONTROL = 'block w-full border border-border bg-card px-3 py-1 font-mono text-foreground'

function controlClass(error?: string): string {
  return cn(CONTROL, error && 'border-destructive')
}

export function TextInput({ value, onChange, def, error }: BuiltinInputProps): ReactNode {
  return (
    <input
      id={def.name}
      type="text"
      value={typeof value === 'string' ? value : ''}
      aria-invalid={error ? true : undefined}
      className={controlClass(error)}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

export function TextareaInput({ value, onChange, def, error }: BuiltinInputProps): ReactNode {
  return (
    <textarea
      id={def.name}
      value={typeof value === 'string' ? value : ''}
      aria-invalid={error ? true : undefined}
      className={controlClass(error)}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

export function NumberInput({ value, onChange, def, error }: BuiltinInputProps): ReactNode {
  return (
    <input
      id={def.name}
      type="number"
      value={typeof value === 'number' ? value : ''}
      aria-invalid={error ? true : undefined}
      className={controlClass(error)}
      onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.valueAsNumber)}
    />
  )
}

export function BooleanInput({ value, onChange, def }: BuiltinInputProps): ReactNode {
  return (
    <input
      id={def.name}
      type="checkbox"
      checked={value === true}
      aria-label={def.label ?? def.name}
      onChange={(e) => onChange(e.target.checked)}
    />
  )
}

export function SelectInput({ value, onChange, def, error }: BuiltinInputProps): ReactNode {
  const options = def.type === 'select' || def.type === 'multiselect' ? def.options : []
  return (
    <select
      id={def.name}
      value={typeof value === 'string' ? value : ''}
      aria-invalid={error ? true : undefined}
      className={controlClass(error)}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">—</option>
      {options.map((o) => {
        const val = typeof o === 'string' ? o : o.value
        const label = typeof o === 'string' ? o : o.label
        return (
          <option key={val} value={val}>
            {label}
          </option>
        )
      })}
    </select>
  )
}

export function DateInput({ value, onChange, def, error }: BuiltinInputProps): ReactNode {
  return (
    <input
      id={def.name}
      type="date"
      value={typeof value === 'string' ? value : ''}
      aria-invalid={error ? true : undefined}
      className={controlClass(error)}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

export const BUILTIN_INPUTS: Record<string, BuiltinInputComponent> = {
  text: TextInput,
  textarea: TextareaInput,
  number: NumberInput,
  boolean: BooleanInput,
  select: SelectInput,
  date: DateInput,
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- builtins`
Expected: PASS (all describe blocks green).

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/form/inputs/builtins.tsx packages/admin/src/form/inputs/builtins.test.tsx
git commit -m "feat(admin): add built-in scalar field inputs + registry"
```

---

### Task 3: `resolveInput`

**Files:**

- Create: `packages/admin/src/form/resolveInput.ts`
- Test: `packages/admin/src/form/resolveInput.test.ts`

**Interfaces:**

- Consumes: `BUILTIN_INPUTS`, `BuiltinInputComponent` (Task 2); `FieldDef` from `@quoin/core`; `InputDefinition`, `InputRegistry` from `@quoin/react`.
- Produces:
  - `type ResolvedInput = { kind: 'builtin'; component: BuiltinInputComponent } | { kind: 'custom'; input: InputDefinition<unknown> | undefined }`
  - `function resolveInput(def: FieldDef, registry?: InputRegistry): ResolvedInput | undefined` — built-in by `def.type`; `custom:<name>` looked up in `registry`; `undefined` when no built-in matches (e.g. `blocks`, `richtext`, `image` — deferred field types).

- [ ] **Step 1: Write the failing test**

```ts
// packages/admin/src/form/resolveInput.test.ts
import type { FieldDef } from '@quoin/core'
import { createInputRegistry, defineInput } from '@quoin/react'
import { describe, expect, it } from 'vitest'
import { TextInput } from './inputs/builtins'
import { resolveInput } from './resolveInput'

describe('resolveInput', () => {
  it('resolves a built-in type to its component', () => {
    const result = resolveInput({ type: 'text' } as FieldDef)
    expect(result).toEqual({ kind: 'builtin', component: TextInput })
  })

  it('resolves custom:<name> from the registry', () => {
    const color = defineInput<string>({ name: 'color', component: () => null })
    const registry = createInputRegistry([color])
    const result = resolveInput({ type: 'custom:color' } as FieldDef, registry)
    expect(result).toEqual({ kind: 'custom', input: color })
  })

  it('returns a custom result with undefined input when not registered', () => {
    const result = resolveInput({ type: 'custom:missing' } as FieldDef, createInputRegistry([]))
    expect(result).toEqual({ kind: 'custom', input: undefined })
  })

  it('returns undefined for a not-yet-supported built-in type', () => {
    expect(resolveInput({ type: 'blocks' } as FieldDef)).toBeUndefined()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- resolveInput`
Expected: FAIL — `Failed to resolve import './resolveInput'`.

- [ ] **Step 3: Implement**

```ts
// packages/admin/src/form/resolveInput.ts
import type { FieldDef } from '@quoin/core'
import type { InputDefinition, InputRegistry } from '@quoin/react'
import { BUILTIN_INPUTS, type BuiltinInputComponent } from './inputs/builtins'

export type ResolvedInput =
  | { kind: 'builtin'; component: BuiltinInputComponent }
  | { kind: 'custom'; input: InputDefinition<unknown> | undefined }

const CUSTOM_PREFIX = 'custom:'

export function resolveInput(def: FieldDef, registry?: InputRegistry): ResolvedInput | undefined {
  if (def.type.startsWith(CUSTOM_PREFIX)) {
    const name = def.type.slice(CUSTOM_PREFIX.length)
    return { kind: 'custom', input: registry?.get(name) }
  }
  const component = BUILTIN_INPUTS[def.type]
  return component ? { kind: 'builtin', component } : undefined
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- resolveInput`
Expected: PASS.

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/form/resolveInput.ts packages/admin/src/form/resolveInput.test.ts
git commit -m "feat(admin): resolve field defs to built-in or custom inputs"
```

---

### Task 4: `validateField`

**Files:**

- Create: `packages/admin/src/form/validateField.ts`
- Test: `packages/admin/src/form/validateField.test.ts`

**Interfaces:**

- Consumes: `FieldDef`, `buildFieldSchema` from `@quoin/core`.
- Produces: `function validateField(def: FieldDef, value: unknown): string | undefined` — returns the first error message, or `undefined` when valid. Enforces `required` for empty/undefined/null **before** the Zod check (because `z.string()` accepts `''`).

- [ ] **Step 1: Write the failing test**

```ts
// packages/admin/src/form/validateField.test.ts
import type { FieldDef } from '@quoin/core'
import { describe, expect, it } from 'vitest'
import { validateField } from './validateField'

describe('validateField', () => {
  it('flags a required field that is empty', () => {
    const def = { type: 'text', label: 'Title', required: true } as FieldDef
    expect(validateField(def, '')).toMatch(/required/i)
    expect(validateField(def, undefined)).toMatch(/required/i)
  })

  it('passes a required field with a value', () => {
    const def = { type: 'text', label: 'Title', required: true } as FieldDef
    expect(validateField(def, 'hello')).toBeUndefined()
  })

  it('allows an empty optional field', () => {
    const def = { type: 'text', label: 'Subtitle' } as FieldDef
    expect(validateField(def, undefined)).toBeUndefined()
  })

  it('flags a value that violates the field type schema', () => {
    const def = { type: 'number', label: 'Count', required: true } as FieldDef
    expect(validateField(def, 'not-a-number')).toBeDefined()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- validateField`
Expected: FAIL — `Failed to resolve import './validateField'`.

- [ ] **Step 3: Implement**

```ts
// packages/admin/src/form/validateField.ts
import type { FieldDef } from '@quoin/core'
import { buildFieldSchema } from '@quoin/core'

function isEmpty(value: unknown): boolean {
  return value === undefined || value === null || value === ''
}

export function validateField(def: FieldDef, value: unknown): string | undefined {
  if (def.required && isEmpty(value)) {
    return `${def.label ?? 'This field'} is required`
  }
  const result = buildFieldSchema(def).safeParse(value)
  if (result.success) return undefined
  return result.error.issues[0]?.message
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- validateField`
Expected: PASS.

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/form/validateField.ts packages/admin/src/form/validateField.test.ts
git commit -m "feat(admin): add per-field validation helper"
```

---

### Task 5: Admin store context

**Files:**

- Create: `packages/admin/src/store/AdminStoreContext.tsx`
- Test: `packages/admin/src/store/AdminStoreContext.test.tsx`

**Interfaces:**

- Consumes: `createEditorStore`, `EditorStore` from `@quoin/react`.
- Produces:
  - `function AdminStoreProvider(props: { store?: EditorStore; children: ReactNode }): ReactNode` — provides the given store, or creates one on first render if omitted.
  - `function useEditorStore(): EditorStore` — throws if used outside the provider.

- [ ] **Step 1: Write the failing test**

```tsx
// packages/admin/src/store/AdminStoreContext.test.tsx
import { createEditorStore } from '@quoin/react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AdminStoreProvider, useEditorStore } from './AdminStoreContext'

afterEach(cleanup)

function Probe() {
  const store = useEditorStore()
  return <span data-testid="probe">{typeof store.getState}</span>
}

describe('AdminStoreContext', () => {
  it('provides the injected store', () => {
    const store = createEditorStore()
    render(
      <AdminStoreProvider store={store}>
        <Probe />
      </AdminStoreProvider>,
    )
    expect(screen.getByTestId('probe')).toHaveTextContent('function')
  })

  it('throws when used outside the provider', () => {
    expect(() => render(<Probe />)).toThrow(/AdminStoreProvider/)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- AdminStoreContext`
Expected: FAIL — `Failed to resolve import './AdminStoreContext'`.

- [ ] **Step 3: Implement**

```tsx
// packages/admin/src/store/AdminStoreContext.tsx
import { createEditorStore, type EditorStore } from '@quoin/react'
import { createContext, useContext, useState, type ReactNode } from 'react'

const AdminStoreContext = createContext<EditorStore | null>(null)

export interface AdminStoreProviderProps {
  store?: EditorStore
  children: ReactNode
}

export function AdminStoreProvider({ store, children }: AdminStoreProviderProps): ReactNode {
  const [created] = useState<EditorStore>(() => store ?? createEditorStore())
  return <AdminStoreContext.Provider value={created}>{children}</AdminStoreContext.Provider>
}

export function useEditorStore(): EditorStore {
  const store = useContext(AdminStoreContext)
  if (!store) {
    throw new Error('useEditorStore must be used within an AdminStoreProvider')
  }
  return store
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- AdminStoreContext`
Expected: PASS.

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/store/AdminStoreContext.tsx packages/admin/src/store/AdminStoreContext.test.tsx
git commit -m "feat(admin): add editor store context for views"
```

---

### Task 6: `Field` component

**Files:**

- Create: `packages/admin/src/form/Field.tsx`
- Test: `packages/admin/src/form/Field.test.tsx`

**Interfaces:**

- Consumes: `useEditorStore` (Task 5); `resolveInput` (Task 3); `validateField` (Task 4); `FieldInput` (`= FieldDef & { name }`), `InputRegistry` from `@quoin/react`; `FieldDef` from `@quoin/core`; `useStore` from `zustand`.
- Produces: `function Field(props: FieldProps): ReactNode` where `FieldProps = { name: string; def: FieldDef; docKey: string; registry?: InputRegistry }`. Reads the field's value from the store at `docKey`/`name`, renders a `<label>` + the resolved input, writes changes via `setValue`, shows a validation message after the field is blurred (touched), and renders nothing when `def.showIf(docData)` is `false`. Outer wrapper carries `data-quoin-field={name}`.

- [ ] **Step 1: Write the failing test**

```tsx
// packages/admin/src/form/Field.test.tsx
import type { FieldDef } from '@quoin/core'
import { createEditorStore } from '@quoin/react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AdminStoreProvider } from '../store/AdminStoreContext'
import { Field } from './Field'

afterEach(cleanup)

function setup(def: FieldDef, name: string, data: Record<string, unknown> = {}) {
  const store = createEditorStore()
  store.getState().open('home', { collection: 'home', data, baseData: data })
  const utils = render(
    <AdminStoreProvider store={store}>
      <Field name={name} def={def} docKey="home" />
    </AdminStoreProvider>,
  )
  return { store, ...utils }
}

describe('Field', () => {
  it('renders the label and the stored value', () => {
    setup({ type: 'text', label: 'Title' } as FieldDef, 'title', { title: 'Hi' })
    expect(screen.getByText('Title')).toBeInTheDocument()
    expect(screen.getByRole('textbox')).toHaveValue('Hi')
  })

  it('writes edits back to the store', () => {
    const { store } = setup({ type: 'text', label: 'Title' } as FieldDef, 'title', { title: 'a' })
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'abc' } })
    expect(store.getState().getValue('home', 'title')).toBe('abc')
  })

  it('shows a required error only after the field is blurred', () => {
    setup({ type: 'text', label: 'Title', required: true } as FieldDef, 'title', { title: '' })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    fireEvent.blur(screen.getByRole('textbox'))
    expect(screen.getByRole('alert')).toHaveTextContent(/required/i)
  })

  it('hides the field when showIf returns false', () => {
    const def = {
      type: 'text',
      label: 'Subtitle',
      showIf: (doc: Record<string, unknown>) => doc.show === true,
    } as FieldDef
    setup(def, 'subtitle', { show: false })
    expect(screen.queryByText('Subtitle')).not.toBeInTheDocument()
  })

  it('renders an unsupported placeholder for types with no input', () => {
    setup({ type: 'blocks', label: 'Body' } as FieldDef, 'body')
    expect(screen.getByText(/unsupported/i)).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- Field`
Expected: FAIL — `Failed to resolve import './Field'`.

- [ ] **Step 3: Implement**

```tsx
// packages/admin/src/form/Field.tsx
import type { FieldDef } from '@quoin/core'
import type { FieldInput, InputRegistry } from '@quoin/react'
import { useState, type ReactNode } from 'react'
import { useStore } from 'zustand'
import { useEditorStore } from '../store/AdminStoreContext'
import { resolveInput } from './resolveInput'
import { validateField } from './validateField'

export interface FieldProps {
  name: string
  def: FieldDef
  docKey: string
  registry?: InputRegistry
}

const EMPTY_DOC: Record<string, unknown> = {}

export function Field({ name, def, docKey, registry }: FieldProps): ReactNode {
  const store = useEditorStore()
  const value = useStore(store, (s) => s.getValue(docKey, name))
  const docData = useStore(store, (s) => s.documents[docKey]?.data ?? EMPTY_DOC)
  const [touched, setTouched] = useState(false)

  if (def.showIf && !def.showIf(docData)) return null

  const fieldInput: FieldInput = { ...def, name }
  const error = touched ? validateField(def, value) : undefined
  const onChange = (next: unknown) => store.getState().setValue(docKey, name, next)
  const resolved = resolveInput(def, registry)

  return (
    <div data-quoin-field={name} className="mb-4" onBlur={() => setTouched(true)}>
      <label htmlFor={name} className="text-foreground mb-1 block font-mono text-sm">
        {def.label ?? name}
        {def.required ? ' *' : ''}
      </label>
      {resolved?.kind === 'builtin' ? (
        <resolved.component value={value} onChange={onChange} def={fieldInput} error={error} />
      ) : resolved?.kind === 'custom' && resolved.input ? (
        <resolved.input.component
          value={value}
          onChange={onChange}
          field={{ name, label: def.label, required: def.required }}
          error={error}
        />
      ) : (
        <p data-unsupported className="text-muted">
          Unsupported field type: {def.type}
        </p>
      )}
      {def.description ? <p className="text-muted mt-1 text-sm">{def.description}</p> : null}
      {error ? (
        <p role="alert" className="text-destructive mt-1 text-sm">
          {error}
        </p>
      ) : null}
    </div>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- Field`
Expected: PASS (all five cases).

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/form/Field.tsx packages/admin/src/form/Field.test.tsx
git commit -m "feat(admin): add store-bound Field with validation and showIf"
```

---

### Task 7: `DocumentForm`

**Files:**

- Create: `packages/admin/src/form/DocumentForm.tsx`
- Test: `packages/admin/src/form/DocumentForm.test.tsx`

**Interfaces:**

- Consumes: `Field` (Task 6); `useEditorStore` (Task 5); `CollectionDef`, `DocumentData` from `@quoin/core`; `InputRegistry` from `@quoin/react`.
- Produces: `function DocumentForm(props: DocumentFormProps): ReactNode` where `DocumentFormProps = { collection: string; def: CollectionDef; docKey: string; initialData?: DocumentData; slug?: string; registry?: InputRegistry }`. On mount, if the doc isn't already open in the store, seeds it (`initialData` merged over field `default`s) and `open`s it. Renders one `Field` per `def.fields` entry in declared order inside a `<form data-document-form={docKey}>`.

- [ ] **Step 1: Write the failing test**

```tsx
// packages/admin/src/form/DocumentForm.test.tsx
import type { CollectionDef } from '@quoin/core'
import { createEditorStore } from '@quoin/react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AdminStoreProvider } from '../store/AdminStoreContext'
import { DocumentForm } from './DocumentForm'

afterEach(cleanup)

const def: CollectionDef = {
  type: 'single',
  label: 'Home',
  fields: {
    title: { type: 'text', label: 'Title', default: 'Untitled' },
    count: { type: 'number', label: 'Count' },
  },
}

function setup() {
  const store = createEditorStore()
  const utils = render(
    <AdminStoreProvider store={store}>
      <DocumentForm collection="home" def={def} docKey="home" />
    </AdminStoreProvider>,
  )
  return { store, ...utils }
}

describe('DocumentForm', () => {
  it('seeds the document with field defaults and renders a field per definition', () => {
    const { store } = setup()
    expect(store.getState().getValue('home', 'title')).toBe('Untitled')
    expect(screen.getByLabelText('Title')).toHaveValue('Untitled')
    expect(screen.getByLabelText('Count')).toBeInTheDocument()
  })

  it('renders fields in declared order', () => {
    setup()
    const fields = document.querySelectorAll('[data-quoin-field]')
    expect([...fields].map((f) => f.getAttribute('data-quoin-field'))).toEqual(['title', 'count'])
  })

  it('editing a field updates the store and marks the document dirty', () => {
    const { store } = setup()
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Hello' } })
    expect(store.getState().getValue('home', 'title')).toBe('Hello')
    expect(store.getState().isDirty('home')).toBe(true)
  })

  it('does not reopen an already-open document', () => {
    const store = createEditorStore()
    store
      .getState()
      .open('home', { collection: 'home', data: { title: 'Kept' }, baseData: { title: 'Kept' } })
    render(
      <AdminStoreProvider store={store}>
        <DocumentForm collection="home" def={def} docKey="home" />
      </AdminStoreProvider>,
    )
    expect(store.getState().getValue('home', 'title')).toBe('Kept')
  })
})
```

Note on the order test: `getByLabelText('Title')` relies on each input's `id={def.name}` (Task 2) matching the `<label htmlFor={name}>` (Task 6).

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @quoin/admin test -- DocumentForm`
Expected: FAIL — `Failed to resolve import './DocumentForm'`.

- [ ] **Step 3: Implement**

```tsx
// packages/admin/src/form/DocumentForm.tsx
import type { CollectionDef, DocumentData } from '@quoin/core'
import type { InputRegistry } from '@quoin/react'
import { useEffect, type ReactNode } from 'react'
import { useEditorStore } from '../store/AdminStoreContext'
import { Field } from './Field'

export interface DocumentFormProps {
  collection: string
  def: CollectionDef
  docKey: string
  initialData?: DocumentData
  slug?: string
  registry?: InputRegistry
}

function seedData(def: CollectionDef, initialData?: DocumentData): DocumentData {
  const data: DocumentData = { ...(initialData ?? {}) }
  for (const [name, field] of Object.entries(def.fields)) {
    if (data[name] === undefined && field.default !== undefined) {
      data[name] = field.default
    }
  }
  return data
}

export function DocumentForm({
  collection,
  def,
  docKey,
  initialData,
  slug,
  registry,
}: DocumentFormProps): ReactNode {
  const store = useEditorStore()

  useEffect(() => {
    if (store.getState().documents[docKey]) return
    const data = seedData(def, initialData)
    store.getState().open(docKey, { collection, slug, data, baseData: data })
  }, [store, docKey, collection, slug, def, initialData])

  return (
    <form data-document-form={docKey}>
      {Object.entries(def.fields).map(([name, field]) => (
        <Field key={name} name={name} def={field} docKey={docKey} registry={registry} />
      ))}
    </form>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @quoin/admin test -- DocumentForm`
Expected: PASS (all four cases).

- [ ] **Step 5: Typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: both pass.

```bash
git add packages/admin/src/form/DocumentForm.tsx packages/admin/src/form/DocumentForm.test.tsx
git commit -m "feat(admin): add DocumentForm seeding + rendering collection fields"
```

---

### Task 8: Wire the store provider + SingleDocumentView

**Files:**

- Modify: `packages/admin/src/AdminApp.tsx`
- Modify: `packages/admin/src/views/views.tsx`
- Modify: `packages/admin/src/views/ViewRouter.test.tsx`
- Modify: `packages/admin/src/AdminApp.test.tsx`

**Interfaces:**

- Consumes: `AdminStoreProvider` (Task 5); `DocumentForm` (Task 7).
- Produces: `AdminApp` wraps the shell in `AdminStoreProvider`; `SingleDocumentView` renders a `DocumentForm` for the singleton (docKey = collection name).

- [ ] **Step 1: Update the ViewRouter test to provide a store, then assert the form renders**

`ViewRouter` now renders `SingleDocumentView` → `DocumentForm` → `useEditorStore`, which throws without a provider. Wrap the existing renders. Add a helper at the top of `packages/admin/src/views/ViewRouter.test.tsx` and use it for every `render(...)` call in the file:

```tsx
import { createEditorStore } from '@quoin/react'
import { AdminStoreProvider } from '../store/AdminStoreContext'

function renderRouted(ui: ReactNode) {
  return render(<AdminStoreProvider store={createEditorStore()}>{ui}</AdminStoreProvider>)
}
```

Replace each `render(<ViewRouter ... />)` with `renderRouted(<ViewRouter ... />)`. Add a `ReactNode` type import if not present (`import type { ReactNode } from 'react'`). Add one new assertion to the single-collection case:

```tsx
it('renders a document form for a single collection', () => {
  const { container } = renderRouted(
    <ViewRouter config={config} route={{ kind: 'collection', collection: 'home' }} />,
  )
  expect(container.querySelector('[data-view="single"]')).toBeInTheDocument()
  expect(container.querySelector('[data-document-form="home"]')).toBeInTheDocument()
})
```

(Keep the existing `config` fixture; ensure its `home` collection is `type: 'single'` with at least one field. If the fixture's `home` has no `fields`, add `fields: { title: { type: 'text', label: 'Title' } }`.)

- [ ] **Step 2: Run the ViewRouter test to verify the new assertion fails**

Run: `pnpm --filter @quoin/admin test -- ViewRouter`
Expected: FAIL — `[data-document-form="home"]` not found (SingleDocumentView is still the placeholder).

- [ ] **Step 3: Wire `SingleDocumentView` to `DocumentForm`**

In `packages/admin/src/views/views.tsx`, add the import and replace the `SingleDocumentView` body (leave `HomeView`, `ListView`, `ItemView`, `NotFoundView` unchanged):

```tsx
import { DocumentForm } from '../form/DocumentForm'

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
      <DocumentForm collection={collection} def={def} docKey={collection} />
    </section>
  )
}
```

- [ ] **Step 4: Wrap `AdminApp` in the store provider**

In `packages/admin/src/AdminApp.tsx`, add the import and wrap the shell:

```tsx
import { AdminStoreProvider } from './store/AdminStoreContext'
```

```tsx
return (
  <AdminStoreProvider>
    <AppShell items={items}>
      <ViewRouter config={config} route={router.route} />
    </AppShell>
  </AdminStoreProvider>
)
```

- [ ] **Step 5: Add an AdminApp integration assertion**

In `packages/admin/src/AdminApp.test.tsx`, add a test that selecting a single collection shows its form (uses the existing `config` fixture; ensure a `single` collection named e.g. `home` with a `title` field exists in the fixture, adding fields if needed):

```tsx
it('renders the document form when a single collection is selected', () => {
  const { container } = render(<AdminApp config={config} />)
  fireEvent.click(within(screen.getByRole('navigation')).getByText('Home'))
  expect(container.querySelector('[data-document-form="home"]')).toBeInTheDocument()
  expect(screen.getByLabelText('Title')).toBeInTheDocument()
})
```

- [ ] **Step 6: Run the affected tests to verify they pass**

Run: `pnpm --filter @quoin/admin test -- ViewRouter AdminApp`
Expected: PASS (router routes + form renders; AdminApp integration green).

- [ ] **Step 7: Full suite, typecheck, lint, commit**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: all pass.

```bash
git add packages/admin/src/AdminApp.tsx packages/admin/src/views/views.tsx packages/admin/src/views/ViewRouter.test.tsx packages/admin/src/AdminApp.test.tsx
git commit -m "feat(admin): render document form in single collection view"
```

---

### Task 9: Barrel + full verification + changeset

**Files:**

- Modify: `packages/admin/src/index.ts`

**Interfaces:**

- Produces: public exports for the form layer (`DocumentForm`, `Field`, built-in inputs + map, `resolveInput`, `validateField`, `AdminStoreProvider`, `useEditorStore`) and their types.

- [ ] **Step 1: Append to `packages/admin/src/index.ts`** (keep existing exports)

```ts
// Document form
export { AdminStoreProvider, useEditorStore } from './store/AdminStoreContext'
export type { AdminStoreProviderProps } from './store/AdminStoreContext'
export { DocumentForm } from './form/DocumentForm'
export type { DocumentFormProps } from './form/DocumentForm'
export { Field } from './form/Field'
export type { FieldProps } from './form/Field'
export { resolveInput } from './form/resolveInput'
export type { ResolvedInput } from './form/resolveInput'
export { validateField } from './form/validateField'
export {
  BUILTIN_INPUTS,
  TextInput,
  TextareaInput,
  NumberInput,
  BooleanInput,
  SelectInput,
  DateInput,
} from './form/inputs/builtins'
export type { BuiltinInputProps, BuiltinInputComponent } from './form/inputs/builtins'
```

- [ ] **Step 2: Run the full package gate**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin build && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: all pass; `dist/index.js` + `dist/index.d.ts` + `dist/admin.css` produced.

- [ ] **Step 3: Run the workspace check (incl. frozen-lockfile sanity)**

Run: `pnpm check`
Expected: PASS across the workspace. Then run `pnpm install --frozen-lockfile` and confirm it exits 0 (lockfile from Task 1 matches `package.json`). If Knip flags any new export as unused, confirm it's re-exported from `index.ts` (entry exports aren't reported).

- [ ] **Step 4: Add a changeset and commit**

```bash
# .changeset/quoin-admin-document-form.md → '"@quoin/admin": minor'
# body: "admin document form: collection fields render as registry-resolved inputs bound to the editor store, with per-field validation, showIf, and a single-collection edit view"
git add packages/admin/src/index.ts .changeset
git commit -m "feat(admin): expose document form public API"
```

---

## Self-Review

**1. Spec coverage (§6.1 / §6.3):**

- Collections' fields render via a shared input registry → built-in inputs keyed by `type` (Task 2) + custom-input resolution via `@quoin/react`'s `InputRegistry` (Task 3). ✓
- Every field's common props honored: `label`, `required` (Task 6 label + Task 4 validation), `default` (Task 7 seeding), `description` (Task 6), `validate` (Task 4 via `buildFieldSchema`), `showIf` conditional visibility (Task 6). ✓
- Custom-input contract (`{ value, onChange, field, error }`) is consumed unchanged from `@quoin/react` (Task 6 custom branch). ✓
- Live, inline validation against Zod + `required`, errors render inline at the field (Task 6, after blur). ✓ — debounce is deferred (validation is synchronous per-change; §6.3 "debounced" is a refinement, noted below).
- `single` collection opens the edit form directly from the menu (Task 8 — `SingleDocumentView` → `DocumentForm`). ✓

**2. Placeholder scan:** No TBD/TODO. The "Unsupported field type" placeholder (Task 6) is a deliberate, tested graceful fallback for field types deferred to later slices (`blocks`, `richtext`, `image`/`file`, `link`, `color`, `reference`, `list`, `group`, `code`, `json`, `multiselect`), not a vacuous stub.

**3. Type/name consistency:** `BuiltinInputProps`/`BuiltinInputComponent` (Task 2) consumed by `resolveInput`'s `ResolvedInput` (Task 3) and rendered by `Field` (Task 6). `ResolvedInput` discriminant (`kind: 'builtin' | 'custom'`) matches `Field`'s branch checks. `FieldInput` (`= FieldDef & { name }`, from `@quoin/react`) constructed in `Field` and passed to built-ins. `validateField(def, value)` signature consistent across Tasks 4/6. `DocumentForm`'s `docKey`/`collection`/`slug`/`initialData` (Task 7) match `SingleDocumentView`'s usage (Task 8, docKey = collection). `useEditorStore()`/`AdminStoreProvider` (Task 5) consumed by `Field`, `DocumentForm`, and `AdminApp`. `DocumentData = Record<string, unknown>` (core) matches `seedData`'s indexing.

**Deferred (explicit, each a later plan/slice):**

- **react-hook-form**: §5.1 names rhf + Zod for "self-contained forms (collection documents)". This slice deliberately binds the form directly to the already-merged Zustand editor store — the working-set source of truth that §6.2 (cross-document autosave, dirty tracking, single Publish) requires — rather than introducing a second form-state library that would duplicate that state. rhf can be layered later purely for field-array/validation ergonomics if needed. **This is the one design decision to confirm at the spec-review gate.**
- The remaining field types (`blocks` → canvas integration, `richtext` → Tiptap, media/`link`/`reference`/`color`/`list`/`group`/`code`/`json`/`multiselect`) — each its own slice; `Field` renders the tested "unsupported" placeholder until then.
- `multiple`-collection list + item editing (the `@tanstack/react-table` ListView slice; `ItemView` stays a placeholder here).
- Working-set indicators, Publish/Discard, IndexedDB persistence, adapter-backed load/save (§6.2) — a later slice; this form seeds from field defaults / injected `initialData` only.
- Debounced validation, the field **sidebar** layout (focused-field reveal grid, §5.1), and `pages` custom admin screens.
