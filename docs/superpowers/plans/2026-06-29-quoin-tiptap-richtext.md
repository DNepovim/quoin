# @quoin/react Tiptap Richtext Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add rich-text editing for the `richtext` field type via Tiptap. A block author renders `<RichText field={useField({ type: 'richtext' })} />`: in edit mode it's a Tiptap editor bound to the field's value/`setValue`; on the public site it renders the stored HTML statically. Completes the in-place editing story (plain text already shipped).

**Architecture:** Richtext can't use the plain-text spread (`<h1 {...f}/>`) because it needs a managed editor instance, so it gets a dedicated `<RichText>` component. `RichText` detects mode from the field shape — `field.setValue` present ⇒ edit (render `<RichTextEditor>`), absent ⇒ public (render the stored HTML via `dangerouslySetInnerHTML`). `RichTextEditor` wraps Tiptap's `useEditor` (StarterKit) initialized from the field value, calls `onChange(editor.getHTML())` on update, and syncs external value→editor when not focused (so store undo/redo reflects). Content is stored as an **HTML string**.

**Tech Stack:** React 19, `@tiptap/react` + `@tiptap/starter-kit` + `@tiptap/pm`, the existing `@quoin/react` runtime (`useField` already returns `value` + `setValue` for richtext in edit mode), Vitest 3 + `@testing-library/react` + jsdom.

**Spec:** `docs/superpowers/specs/2026-06-23-git-cms-visual-editor-design.md` (§5/§5.1 richtext, §6 content). Note: the spec's illustrative `<div {...subheadline}/>` for richtext is superseded — richtext genuinely requires the `<RichText>` component (documented here).

## Global Constraints

- **Package:** `@quoin/react`. New files under `src/richtext/`. ESM, React 19 peer.
- **Field type:** `richtext`. `useField({ type: 'richtext' })` already returns (edit) `{ value, name, setValue, 'data-quoin-field', children }` and (public) `{ value, name, children }` — **no useField change required**; `RichText` consumes `value`/`setValue`/`data-quoin-field`.
- **Serialization:** richtext value is an **HTML string** (`editor.getHTML()`); public render is `dangerouslySetInnerHTML`. Authors are trusted (they commit to the repo), as with MDX — sanitization is a documented future option, not in scope. MDX-native richtext serialization is out of scope.
- **Mode detection:** `RichText` branches on `field.setValue` presence (edit) vs absence (public) — consistent with the isomorphic `useField` contract. No dependency on reading the context directly.
- **Edits route through the store:** `onChange` calls `field.setValue(html)`, which goes through the store's `setValue` → command-pattern undo/redo + working set (same as everything else).
- **Tiptap + jsdom contingency (important):** ProseMirror/Tiptap relies on DOM/selection APIs jsdom implements only partially and may throw on mount. Therefore: **unit-test OUR wiring by boundary-mocking `@tiptap/react`** (a fake `useEditor`/`EditorContent`) — this deterministically verifies `RichTextEditor` initializes content from `value`, wires `onUpdate → onChange(getHTML())`, and syncs external value. **The public HTML-render path is tested for real** (no Tiptap). Real editor keystroke/selection behavior is **browser/manual**. If a real Tiptap mount happens to work in jsdom, an additional smoke assertion (initial content text visible) is welcome but must be skipped/narrowed gracefully if it throws — documented, never a vacuous pass.
- **Tiptap + React 19 contingency:** if the chosen Tiptap version has a React 19 peer conflict on install, report it (try `@tiptap/*@^2` first; the controller may bump to v3).
- **Commits:** Conventional Commits.

## File structure

```
packages/react/src/richtext/
  RichTextEditor.tsx       (new) Tiptap editor: value↔onChange + external sync
  RichTextEditor.test.tsx  (new) boundary-mocked wiring tests
  RichText.tsx             (new) public/edit switch; public renders stored HTML
  RichText.test.tsx        (new)
```

---

### Task 1: Add Tiptap dependencies

**Files:**

- Modify: `packages/react/package.json`

**Interfaces:**

- Produces: `@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/pm` available under `@quoin/react`.

- [ ] **Step 1: Add to `packages/react/package.json` `dependencies`**

```json
"@tiptap/pm": "^2.11.0",
"@tiptap/react": "^2.11.0",
"@tiptap/starter-kit": "^2.11.0"
```

(Keep existing deps. Alphabetical order: the `@tiptap/*` entries sort after `@quoin/*` / `@hookform/*` and before `@tanstack/*`.)

- [ ] **Step 2: Install**

Run: `pnpm install`
Expected: the three Tiptap packages resolve.

> If `pnpm install` reports a **React 19 peer ERROR** (not a warning) for any `@tiptap/*`, do not force-resolve — report BLOCKED with the exact message (the controller may move to `@tiptap/*@^3`). A peer warning with successful install is fine — note it and proceed.

- [ ] **Step 3: Commit**

```bash
git add packages/react/package.json pnpm-lock.yaml
git commit -m "chore(react): add tiptap for richtext editing"
```

---

### Task 2: `RichTextEditor` (Tiptap edit component)

**Files:**

- Create: `packages/react/src/richtext/RichTextEditor.tsx`
- Test: `packages/react/src/richtext/RichTextEditor.test.tsx`

**Interfaces:**

- Consumes: `@tiptap/react` (`useEditor`, `EditorContent`), `@tiptap/starter-kit`.
- Produces: `RichTextEditor({ value, onChange, fieldId? })` — a Tiptap editor seeded from `value` (HTML), calling `onChange(editor.getHTML())` on update, and syncing external `value` → editor when not focused. `RichTextEditorProps` exported.

- [ ] **Step 1: Write the failing test (boundary-mocked)**

`packages/react/src/richtext/RichTextEditor.test.tsx`:

```tsx
import { render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RichTextEditor } from './RichTextEditor'

// Boundary-mock @tiptap/react: Tiptap/ProseMirror is unreliable in jsdom, so we
// verify OUR wiring (content init, onUpdate→onChange, getHTML) deterministically.
// Real editor keystroke behavior is browser/manual.
let lastOptions: {
  content?: string
  onUpdate?: (p: { editor: { getHTML: () => string } }) => void
} | null = null
const fakeEditor = {
  getHTML: vi.fn(() => '<p>edited</p>'),
  isFocused: false,
  commands: { setContent: vi.fn() },
}
vi.mock('@tiptap/react', () => ({
  useEditor: (options: typeof lastOptions) => {
    lastOptions = options
    return fakeEditor
  },
  EditorContent: ({ editor, ...rest }: { editor: unknown }) => (
    <div data-testid="editor-content" {...rest} />
  ),
}))
vi.mock('@tiptap/starter-kit', () => ({ default: {} }))

beforeEach(() => {
  lastOptions = null
  fakeEditor.isFocused = false
  fakeEditor.commands.setContent.mockClear()
})

describe('RichTextEditor', () => {
  it('initializes the editor content from value and renders EditorContent', () => {
    const { getByTestId } = render(
      <RichTextEditor value="<p>hello</p>" onChange={() => {}} fieldId="d:b:body" />,
    )
    expect(lastOptions?.content).toBe('<p>hello</p>')
    const content = getByTestId('editor-content')
    expect(content).toBeInTheDocument()
    expect(content.getAttribute('data-quoin-field')).toBe('d:b:body')
  })

  it('calls onChange with editor HTML on update', () => {
    const onChange = vi.fn()
    render(<RichTextEditor value="<p>hello</p>" onChange={onChange} />)
    // simulate a Tiptap update
    lastOptions?.onUpdate?.({ editor: fakeEditor })
    expect(onChange).toHaveBeenCalledWith('<p>edited</p>')
  })

  it('syncs external value into the editor when not focused', () => {
    fakeEditor.getHTML.mockReturnValueOnce('<p>old</p>')
    fakeEditor.isFocused = false
    render(<RichTextEditor value="<p>new</p>" onChange={() => {}} />)
    expect(fakeEditor.commands.setContent).toHaveBeenCalledWith('<p>new</p>', false)
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @quoin/react test -- RichTextEditor`
Expected: FAIL — cannot find module `./RichTextEditor`.

- [ ] **Step 3: Implement `packages/react/src/richtext/RichTextEditor.tsx`**

```tsx
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useEffect } from 'react'

export interface RichTextEditorProps {
  value: string
  onChange: (html: string) => void
  fieldId?: string
}

export function RichTextEditor({ value, onChange, fieldId }: RichTextEditorProps) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: value,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  })

  // Sync external value (e.g. store undo) into the editor, but never while the
  // user is typing (focused) — avoids clobbering the selection.
  useEffect(() => {
    if (!editor) return
    if (!editor.isFocused && editor.getHTML() !== value) {
      editor.commands.setContent(value, false)
    }
  }, [editor, value])

  return <EditorContent editor={editor} data-quoin-field={fieldId} />
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @quoin/react test -- RichTextEditor`
Expected: PASS (3 wiring tests via the boundary mock).

> If TypeScript complains about `EditorContent`'s `editor` prop type when `editor` can be `null` (useEditor returns `Editor | null`), that is expected — Tiptap's `EditorContent` accepts `Editor | null`. Keep the types honest; do not cast to `any`.

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/richtext/RichTextEditor.tsx packages/react/src/richtext/RichTextEditor.test.tsx
git commit -m "feat(react): add Tiptap RichTextEditor with value/onChange binding"
```

---

### Task 3: `RichText` (public/edit switch)

**Files:**

- Create: `packages/react/src/richtext/RichText.tsx`
- Test: `packages/react/src/richtext/RichText.test.tsx`

**Interfaces:**

- Consumes: `RichTextEditor` (Task 2).
- Produces: `RichText({ field })` — when `field.setValue` is defined (edit), renders `<RichTextEditor>`; otherwise (public) renders the stored HTML via `dangerouslySetInnerHTML`. `RichTextProps`/`RichTextField` exported.

- [ ] **Step 1: Write the failing test**

`packages/react/src/richtext/RichText.test.tsx`:

```tsx
import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { RichText } from './RichText'

// Mock the editor so the edit-branch test doesn't depend on Tiptap-in-jsdom.
vi.mock('./RichTextEditor', () => ({
  RichTextEditor: ({ value, fieldId }: { value: string; fieldId?: string }) => (
    <div data-testid="rt-editor" data-value={value} data-field={fieldId} />
  ),
}))

describe('RichText', () => {
  it('public mode renders the stored HTML', () => {
    const { container } = render(<RichText field={{ value: '<p>hi <strong>there</strong></p>' }} />)
    const host = container.querySelector('[data-quoin-richtext]') as HTMLElement
    expect(host).toBeTruthy()
    expect(host.querySelector('strong')?.textContent).toBe('there')
  })

  it('public mode with no value renders empty', () => {
    const { container } = render(<RichText field={{}} />)
    const host = container.querySelector('[data-quoin-richtext]') as HTMLElement
    expect(host).toBeTruthy()
    expect(host.innerHTML).toBe('')
  })

  it('edit mode (setValue present) renders the editor with the value', () => {
    const setValue = vi.fn()
    const { getByTestId, container } = render(
      <RichText field={{ value: '<p>x</p>', setValue, 'data-quoin-field': 'd:b:body' }} />,
    )
    expect(getByTestId('rt-editor').getAttribute('data-value')).toBe('<p>x</p>')
    expect(getByTestId('rt-editor').getAttribute('data-field')).toBe('d:b:body')
    expect(container.querySelector('[data-quoin-richtext]')).toBeNull()
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @quoin/react test -- RichText.test`
Expected: FAIL — cannot find module `./RichText`.

- [ ] **Step 3: Implement `packages/react/src/richtext/RichText.tsx`**

```tsx
import { RichTextEditor } from './RichTextEditor'

export interface RichTextField {
  value?: unknown
  setValue?: (value: unknown) => void
  'data-quoin-field'?: string
}

export interface RichTextProps {
  field: RichTextField
}

/** Renders a richtext field: a Tiptap editor in edit mode, stored HTML on the public site. */
export function RichText({ field }: RichTextProps) {
  const html = typeof field.value === 'string' ? field.value : ''
  if (field.setValue) {
    return (
      <RichTextEditor value={html} onChange={field.setValue} fieldId={field['data-quoin-field']} />
    )
  }
  return <div data-quoin-richtext dangerouslySetInnerHTML={{ __html: html }} />
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @quoin/react test -- RichText.test`
Expected: PASS — public HTML render (real), empty value, and edit-branch (mocked editor) all verified.

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/richtext/RichText.tsx packages/react/src/richtext/RichText.test.tsx
git commit -m "feat(react): add RichText public/edit switch for richtext fields"
```

---

### Task 4: Barrel export + full verification + changeset

**Files:**

- Modify: `packages/react/src/index.ts`

**Interfaces:**

- Consumes: `RichText`, `RichTextEditor`.
- Produces: public exports `RichText` (+ `RichTextEditor`) and their prop types.

- [ ] **Step 1: Append richtext exports to `packages/react/src/index.ts`**

Add (keep all existing exports):

```ts
// Richtext
export { RichText } from './richtext/RichText'
export type { RichTextProps, RichTextField } from './richtext/RichText'
export { RichTextEditor } from './richtext/RichTextEditor'
export type { RichTextEditorProps } from './richtext/RichTextEditor'
```

- [ ] **Step 2: Run the full package gate**

Run: `pnpm --filter @quoin/react test && pnpm --filter @quoin/react build && pnpm --filter @quoin/react typecheck && pnpm --filter @quoin/react lint`
Expected: all pass; `dist/index.js` + `dist/index.d.ts` produced.

- [ ] **Step 3: Run the workspace check**

Run: `pnpm check`
Expected: PASS across the workspace. If Knip flags `@tiptap/pm` as unused (it's a peer/transitive of `@tiptap/react`/`starter-kit` that consumers must install but our code may not import directly), add `@tiptap/pm` to `knip.config.ts`'s `ignoreDependencies` with a comment (it's required at runtime by Tiptap). Do not remove it from `package.json`.

- [ ] **Step 4: Add a changeset and commit**

```bash
# create .changeset/quoin-tiptap-richtext.md with frontmatter '"@quoin/react": minor'
# body: "richtext editing via Tiptap: <RichText field> renders an editor in edit mode and stored HTML on the public site"
git add packages/react/src/index.ts .changeset knip.config.ts
git commit -m "feat(react): expose RichText public API"
```

---

## Self-Review

**Spec coverage:**

- Richtext editing for the `richtext` field type (§5/§5.1) → Tasks 2–3 (`RichTextEditor` + `RichText`). ✓
- Isomorphism: edit → Tiptap editor; public → stored HTML (§4.3 pattern, applied to richtext) → Task 3 (mode switch on `field.setValue`). ✓
- Edits route through the store → undoable (§6.2) → `onChange = field.setValue` (Task 3) → store `setValue`. ✓
- Content serialization as HTML string (§6) → documented; `getHTML()`/`dangerouslySetInnerHTML`. ✓
- **DX clarification:** richtext uses `<RichText field={useField({type:'richtext'})}/>`, NOT the bare spread — documented in Global Constraints + the component JSDoc, superseding the spec's illustrative `<div {...subheadline}/>`.
- **Deferred (stated):** richtext toolbar/UI (bold/italic buttons — StarterKit provides the schema/keyboard shortcuts; a visible toolbar is a later admin-UI concern); HTML sanitization; MDX-native richtext serialization; image/embed nodes.

**Placeholder scan:** No TBD/TODO. The Tiptap-in-jsdom contingency (boundary-mock `@tiptap/react` for wiring; real test for the public HTML path) is a deliberate, justified strategy — testing our integration at the library boundary, with real editor behavior explicitly browser/manual — not a vacuous pass. The React-19 peer contingency has a concrete BLOCKED path.

**Type/name consistency:** `RichTextEditorProps { value: string; onChange: (html: string) => void; fieldId? }` (Task 2) is consumed by `RichText` (Task 3) passing `html`/`field.setValue`/`field['data-quoin-field']`. `RichTextField` (`{ value?, setValue?, 'data-quoin-field'? }`) is a structural subset of `useField`'s `FieldReturn`, so `<RichText field={useField({type:'richtext'})}/>` typechecks. Barrel names (Task 4) match the exports in their modules. No `useField` change needed — richtext already returns `value` + `setValue` (edit) via the non-inline-text `editProps` path on `main`.
