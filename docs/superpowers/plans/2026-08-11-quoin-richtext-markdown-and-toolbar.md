# Richtext: Markdown Storage + Toolbar & History — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Phases 0 and 1 of the richtext spec. Phase 0 moves richtext storage from an HTML
string to **Markdown**, bounded by a schema Markdown can express. Phase 1 adds the selection
toolbar, link editing, paste sanitisation and placeholder, and rewires undo so the **Zustand
store owns history** — including actually binding the undo/redo keys, which nothing does today.

**Spec:** `docs/superpowers/specs/2026-08-11-quoin-richtext-editing.md` (D1–D7).
Phases 2–5 (slash menu, node handles, per-field schema, media/custom nodes) are out of scope here.

**Tech Stack:** React 19, `@tiptap/react` + `@tiptap/starter-kit` + `@tiptap/pm` (^2.11.0,
already installed), `prosemirror-markdown`, `@tiptap/extension-link`,
`@tiptap/extension-placeholder`, Zustand vanilla store, `motion`, Vitest 3 +
`@testing-library/react` + jsdom.

---

## Findings from the current code (read before starting)

These were verified against `main` and shape several tasks:

1. **The store already has history.** `packages/react/src/store/editor.ts` has
   `history: Command[]`, `cursor`, `undo()`, `redo()`, `canUndo()`, `canRedo()`.
   Command is `{ key, path, prev, next }`.
2. **Nothing calls `undo`/`redo`.** A repo-wide grep finds no caller outside the store's own
   tests — no keyboard binding, no button. Task 1.2 is therefore net-new UI wiring, not a
   rewire.
3. **`setValue` pushes one command per call.** There is no coalescing, so one keystroke in a
   richtext field would become one undo entry. Task 1.1 fixes this in the store.
4. **`Command` carries no selection.** Task 1.1 adds opaque `meta`.
5. **`@quoin/core` needs no change.** `serializeDocument` treats the field value as an opaque
   string. Swapping HTML for Markdown is entirely contained in `@quoin/react`.
6. **MDX collections are currently wrong, and Phase 0 fixes it.** `serializeDocument` with
   `format: 'mdx'` writes `data[bodyKey]` straight into the Markdown body via
   `matter.stringify`. Today that means **HTML is written into an MDX body**. Once richtext
   stores Markdown, that path becomes correct for free — mention it in the changeset.
7. **StarterKit v2 already ships `strike`**; it does **not** ship `link`, `placeholder`,
   `underline` or `image`. Only Link and Placeholder need new dependencies here.

---

## Global Constraints

- **Package:** `@quoin/react`, files under `src/richtext/`. `@quoin/admin` changes only for
  the undo/redo shortcut host (Task 1.2).
- **One schema, one source.** The extension list is built in exactly one place
  (`richtext/extensions.ts`) and consumed by the editor, the Markdown serialiser, the public
  renderer and the paste handler. Two lists would drift and produce content that saves but
  does not load.
- **The bounded schema is §3.1 of the spec:** paragraph, heading, bold, italic, strikethrough,
  inline code, link, bullet list, ordered list, blockquote, code block, horizontal rule,
  image, hard break. **No underline.**
- **Value is still a `string`** — Markdown instead of HTML. No `FieldDef` change in this plan
  (`inline`/`marks`/`nodes` are Phase 4).
- **jsdom reality, stated per test:** `prosemirror-model` and `prosemirror-markdown` are pure
  data — **Phase 0 is fully unit-testable for real**, no boundary mocks. Phase 1's editor
  wiring keeps the existing boundary-mock strategy for `@tiptap/react`; anything requiring
  layout or real selection (bubble placement, caret after undo) is **browser-verified and
  labelled as such**, never asserted vacuously.
- **Animation:** every menu/bubble appearing or disappearing uses `motion` +
  `AnimatePresence` at `0.15s easeInOut`, honouring `useReducedMotion` (`CLAUDE.md`).
- **Rebuild before cross-package checks:** `@quoin/core` → `@quoin/react` → `@quoin/admin`.
- **Commits:** Conventional Commits, one per task.

## File structure

```
packages/react/src/richtext/
  extensions.ts            (new) the single bounded extension list
  extensions.test.ts       (new)
  markdown.ts              (new) doc↔markdown↔html conversion
  markdown.test.ts         (new) round-trip corpus — real, not mocked
  paste.ts                 (new) transformPastedHTML + markdown paste detection
  paste.test.ts            (new)
  BubbleToolbar.tsx        (new) selection toolbar
  BubbleToolbar.test.tsx   (new)
  LinkBubble.tsx           (new) link edit/display bubble
  LinkBubble.test.tsx      (new)
  link.ts                  (new) URL normalisation + protocol allowlist
  link.test.ts             (new)
  RichTextEditor.tsx       (modify) markdown value, store history, toolbar host
  RichText.tsx             (modify) public path renders markdown
packages/react/src/store/
  editor.ts                (modify) coalescing + command meta
packages/admin/src/
  useHistoryShortcuts.ts   (new) Mod-z / Mod-Shift-z, outer doc + canvas iframe
scripts/
  migrate-richtext-html.ts (new) one-time HTML → Markdown migration
```

---

# Phase 0 — Markdown storage

### Task 0.1: Dependencies and the Markdown module boundary

**Files:** Modify `packages/react/package.json`

- [ ] **Step 1: Check whether `@tiptap/pm` already vendors prosemirror-markdown**

```bash
node -e "console.log(Object.keys(require('./node_modules/@tiptap/pm/package.json').exports))"
```

If `./markdown` is listed, import from `@tiptap/pm/markdown` and add **no** new dependency.
If it is not listed, add `prosemirror-markdown` to `dependencies` directly. Record which
branch was taken in the commit body — every later import depends on it.

- [ ] **Step 2: Add the extension dependencies**

```json
"@tiptap/extension-link": "^2.11.0",
"@tiptap/extension-placeholder": "^2.11.0"
```

Match the `^2.11.0` line already used by the other `@tiptap/*` entries; a v3 extension against
a v2 core fails at runtime, not at install.

- [ ] **Step 3: `pnpm install`**, then commit.

```bash
git add packages/react/package.json pnpm-lock.yaml
git commit -m "chore(react): add link, placeholder and markdown deps for richtext"
```

---

### Task 0.2: The bounded extension list

**Files:** Create `packages/react/src/richtext/extensions.ts` + `.test.ts`

**Interfaces:**

- Produces: `richtextExtensions(opts?: RichtextExtensionOpts): Extensions` and
  `richtextSchema(): Schema` (via `getSchema` from `@tiptap/core`).

- [ ] **Step 1: Write the failing test**

Assert the _contract_, not the implementation:

- the schema has nodes `paragraph`, `heading`, `bulletList`, `orderedList`, `listItem`,
  `blockquote`, `codeBlock`, `horizontalRule`, `hardBreak`, `image`
- the schema has marks `bold`, `italic`, `strike`, `code`, `link`
- the schema has **no** `underline` mark — this is D3, and a regression here silently
  reintroduces unserialisable content
- `history` is **disabled** (Task 1.3 depends on it; assert the extension list contains no
  enabled history extension)

- [ ] **Step 2: Implement**

```ts
import { getSchema } from '@tiptap/core'
import Link from '@tiptap/extension-link'
import StarterKit from '@tiptap/starter-kit'

export function richtextExtensions(opts: RichtextExtensionOpts = {}) {
  return [
    StarterKit.configure({
      // The store owns undo/redo (spec §9 / D7). Leaving ProseMirror's history on
      // gives two stacks that diverge without ever erroring.
      history: false,
      heading: { levels: opts.headingLevels ?? [2, 3] },
    }),
    Link.configure({ openOnClick: false, autolink: true, validate: isAllowedHref }),
    // Placeholder is added by RichTextEditor, which is where the resolved text lives.
  ]
}
```

`isAllowedHref` lands in Task 1.5; until then import it as a stub that returns `true` and
leave a `// Task 1.5` marker, or land Task 1.5's `link.ts` first — either order is fine, but
do not ship the stub.

- [ ] **Step 3: Verify, then commit** — `pnpm --filter @quoin/react test -- extensions`.

---

### Task 0.3: Markdown conversion

**Files:** Create `packages/react/src/richtext/markdown.ts` + `.test.ts`

**Interfaces:**

- `markdownToDoc(md: string): Node`
- `docToMarkdown(doc: Node): string`
- `markdownToHtml(md: string): string` — for the public render path
- `htmlToMarkdown(html: string): string` — for migration (Task 0.5) and paste (Task 1.6)

This is the highest-value test surface in the plan and it needs **no mocks** — ProseMirror's
model and markdown packages are pure data structures.

- [ ] **Step 1: Write the failing round-trip test**

A fixture corpus, each entry asserted `docToMarkdown(markdownToDoc(md)) === md`:

| Case         | Fixture                                                     |
| ------------ | ----------------------------------------------------------- |
| Headings     | `## Two` / `### Three`                                      |
| Emphasis     | `**bold**`, `*italic*`, `~~strike~~`, `` `code` ``          |
| Link         | `[label](https://example.com)`                              |
| Bullet list  | `- a` / `- b`, plus a nested second level                   |
| Ordered list | `1. a` / `2. b`                                             |
| Blockquote   | `> quoted`                                                  |
| Code block   | fenced, **with a language tag** — the language must survive |
| Rule         | `---`                                                       |
| Image        | `![alt](/img.png)`                                          |
| Hard break   | two-space or backslash break inside a paragraph             |
| Nesting      | link inside bold inside a list item                         |
| Escaping     | literal `*`, `_`, `#`, `` ` `` and `                        | ` in prose must round-trip unchanged |

Plus the two determinism guarantees:

- `docToMarkdown(doc)` is **stable across calls** — same input, byte-identical output.
- The **empty document serialises to `''`**, not `'\n'` and not `'<p></p>'`. This is what
  `fieldPlaceholder()` in `@quoin/core` uses to decide a field is empty; getting it wrong
  makes every empty richtext field look filled.

- [ ] **Step 2: Implement**

Build a `MarkdownSerializer`/`MarkdownParser` pair over `richtextSchema()`. Start from
prosemirror-markdown's `defaultMarkdownSerializer`/`Parser` and extend for the nodes
StarterKit names differently (`bulletList` vs `bullet_list`, `codeBlock` vs `code_block`,
`hardBreak`, `horizontalRule`, `listItem`) and for `strike` (`~~`), which the defaults do not
include.

Pin the serialiser options explicitly rather than relying on defaults —
bullet marker, emphasis characters, fence character, `tightLists`. An unpinned default that
changes in a minor release rewrites every content file in the repo.

`markdownToHtml` = `markdownToDoc` then `DOMSerializer.fromSchema(schema).serializeFragment`
into a detached container, returning `innerHTML`. Because it goes through the bounded schema,
this is also the §3.4 sanitisation guarantee on the public path.

- [ ] **Step 3: Verify, then commit** — expect the full corpus green.

```bash
git commit -m "feat(react): add markdown serialisation for richtext"
```

---

### Task 0.4: Switch the editor and public renderer to Markdown

**Files:** Modify `packages/react/src/richtext/RichTextEditor.tsx`, `RichText.tsx` and their tests

- [ ] **Step 1: Update the tests first**

`RichTextEditor.test.tsx` currently asserts `onChange` receives `editor.getHTML()`. It must
now assert `onChange` receives **Markdown**, and that `content` is seeded by parsing Markdown.
Keep the existing boundary-mock approach for `@tiptap/react`; extend the fake editor with the
`state.doc` the conversion needs, or have `RichTextEditor` call an injected converter so the
mock stays thin. **Do not** weaken the assertion to "onChange was called".

`RichText.test.tsx`'s public-mode test changes from "renders the stored HTML" to "renders
Markdown as HTML": feed `'hi **there**'` and assert a real `<strong>` in the output. Add a
case asserting that a stored `<script>` in the source does **not** survive — the bounded
schema is the sanitiser, and that property deserves a test that fails loudly if the schema
widens.

- [ ] **Step 2: Implement**

- `RichTextEditor`: seed with `markdownToDoc(value)`, emit `docToMarkdown(editor.state.doc)`
  in `onUpdate`.
- `RichText` public branch: `dangerouslySetInnerHTML={{ __html: markdownToHtml(md) }}`,
  keeping the `data-quoin-richtext` host so existing site CSS is unaffected.

- [ ] **Step 3: Verify, then commit.**

---

### Task 0.5: Migration of existing HTML content

**Files:** Create `scripts/migrate-richtext-html.ts`

- [ ] **Step 1: Write the script**

Walk the content directory, and for every field whose collection config types it as
`richtext`, run `htmlToMarkdown(value)`. Requirements:

- **Dry-run by default.** `--write` performs the change. A content migration that runs on
  import is a data-loss incident waiting to happen.
- **Report lossy conversions.** Anything dropped because it is outside the §3.1 schema —
  `<u>` first among them — is printed with its file and field so the user can decide, rather
  than being silently discarded.
- **Idempotent.** Running it twice must not double-escape; content that is already Markdown
  must pass through unchanged. Test this explicitly.

- [ ] **Step 2: Run in dry-run over the repo's own content and report the output.**

Expect near-zero affected content — richtext has had no toolbar, so little rich content
exists. If the dry run reports more than a handful of lossy conversions, **stop and report**
rather than writing.

- [ ] **Step 3: Commit** (script only; do not run `--write` without the user's say-so).

---

### Task 0.6: Phase 0 gate

- [ ] **Step 1:** `pnpm --filter @quoin/core build && pnpm --filter @quoin/react build` then
      `pnpm check`.
- [ ] **Step 2:** Confirm the known baseline — 2 `ThemeProvider` failures, nothing else. Never
      report green while those are red; report them as the known baseline.
- [ ] **Step 3:** Changeset, `'@quoin/react': major` — the stored value format changes, which
      breaks any consumer holding existing HTML content. Say so plainly, name the migration
      script, and mention that MDX collections now write real Markdown into the body instead
      of HTML (finding 6).

---

# Phase 1 — Toolbar, links and store-owned history

### Task 1.1: Store — coalescing and command meta

**Files:** Modify `packages/react/src/store/editor.ts` + `editor.test.ts`

**Interfaces:**

- `setValue(key, path, value, opts?: { coalesce?: string; meta?: CommandMeta })`
- `Command` gains `at: number`, `coalesce?: string`, `meta?: CommandMeta`
- `CommandMeta = { before?: unknown; after?: unknown }` — **opaque to the store**; the store
  never inspects it. This keeps ProseMirror types out of the store.
- `lastAppliedMeta: unknown` — set by `undo()` to the command's `meta.before` and by `redo()`
  to `meta.after`; cleared by `setValue`.

- [ ] **Step 1: Write the failing tests**

- two `setValue` calls with the same `key`+`path`+`coalesce` tag within the window produce
  **one** history entry, whose `prev` is the _first_ call's prev and whose `next` is the
  _last_ call's next
- the same two calls **more than 500ms apart** produce two entries (fake timers)
- differing `coalesce` tags never merge, and `undefined` never merges
- coalescing does not occur when the cursor is not at the tip (undo, then type → truncate and
  push, as today)
- `undo()` exposes `meta.before` on `lastAppliedMeta`; `redo()` exposes `meta.after`
- existing history/undo/redo tests still pass unchanged — the new argument is optional

- [ ] **Step 2: Implement**

```ts
const COALESCE_MS = 500

setValue: (key, path, value, opts = {}) => {
  const s = get()
  const doc = s.documents[key]
  if (!doc) return
  const at = Date.now()
  const tip = s.cursor === s.history.length - 1 ? s.history[s.cursor] : undefined
  const mergeable =
    opts.coalesce !== undefined &&
    tip !== undefined &&
    tip.coalesce === opts.coalesce &&
    tip.key === key &&
    tip.path === path &&
    at - tip.at < COALESCE_MS

  // Merging rewrites the tip's `next` and keeps its `prev`, so one undo returns to
  // the state before the whole typing run rather than one character back.
  const command: Command = mergeable
    ? { ...tip, next: value, at, meta: { ...tip.meta, after: opts.meta?.after } }
    : { key, path, prev: getPath(doc.data, path), next: value, at, ...opts }

  const history = mergeable
    ? [...s.history.slice(0, s.cursor), command]
    : [...s.history.slice(0, s.cursor + 1), command]
  ...
}
```

> `Date.now()` is what makes the fake-timer tests meaningful; do not reach for a monotonic
> clock the tests cannot control.

- [ ] **Step 3: Verify, then commit** — `pnpm --filter @quoin/react test -- store/editor`.

---

### Task 1.2: Wire undo/redo to the keyboard (net-new)

**Files:** Create `packages/admin/src/useHistoryShortcuts.ts` + test; mount it in the admin shell

Nothing currently calls `undo`/`redo` (finding 2). Without this task the store's history is
unreachable and Phase 1 cannot be demonstrated at all.

- [ ] **Step 1: Write the failing test**

- `Mod+z` calls `store.undo()`; `Mod+Shift+z` and `Mod+y` call `store.redo()`
- both `metaKey` (macOS) and `ctrlKey` (Windows/Linux) are honoured
- a keydown originating inside an `input`, `textarea` or `[contenteditable]` is **ignored** by
  this global handler — the focused editor owns those keys (Task 1.3), and double-handling
  would undo twice per press
- `preventDefault()` is called when handled, so the browser's own undo does not also fire

- [ ] **Step 2: Implement, and attach to both documents**

The canvas is an **iframe**, and a keydown inside it does not bubble to the outer document. A
user who clicks a block and presses `Cmd+Z` has focus inside the iframe, so a listener on the
outer `document` alone silently does nothing. Register on the outer document **and** on the
canvas iframe's `contentDocument`, taking the document from the frame element's
`ownerDocument`/`contentDocument` rather than the ambient `document`. Deregister both on unmount.

- [ ] **Step 3: Verify, then commit.**

> Browser check, not jsdom: click a block, edit a plain text field, press `Cmd+Z` with focus
> inside the canvas, confirm the edit reverts.

---

### Task 1.3: RichTextEditor — store-owned history

**Files:** Modify `packages/react/src/richtext/RichTextEditor.tsx` + test

This is spec §9, and it is the task most likely to look done while being subtly broken.

- [ ] **Step 1: Write the failing tests**

- `onUpdate` calls `onChange` with a `coalesce` tag scoped to this field, so the store merges
  a typing run (assert the tag is passed through; the merging itself is Task 1.1's test)
- **the echo check:** after the editor emits value `V`, a re-render with `value === V` must
  **not** call `setContent` — otherwise every keystroke round-trips through the store and
  resets the document
- **a store-driven change while focused _is_ applied:** with `isFocused === true` and an
  incoming `value` different from the last emitted one, `setContent` **is** called. This is
  the exact case the old `!editor.isFocused` guard blocked, and it is what makes undo work
  while typing — the single most important assertion in this task
- `setContent` is always called with `false` as the second argument, so applying an undo does
  not emit an update that pushes the undo back onto the stack as a new edit

- [ ] **Step 2: Implement**

Replace the `!editor.isFocused` guard with an echo check:

```ts
const lastEmitted = useRef(value)

const editor = useEditor({
  extensions: [...richtextExtensions(), Placeholder.configure({ placeholder })],
  content: markdownToDoc(value),
  onUpdate: ({ editor }) => {
    const md = docToMarkdown(editor.state.doc)
    lastEmitted.current = md
    onChange(md, {
      coalesce: fieldId,
      meta: { before: selectionBefore.current, after: sel(editor) },
    })
  },
})

// Store-driven changes (undo/redo, another client, a form reset) must land even while
// the field is focused — undo fires *during* typing. Only the editor's own round-trip
// is ignored.
useEffect(() => {
  if (!editor || value === lastEmitted.current) return
  lastEmitted.current = value
  editor.commands.setContent(markdownToDoc(value), false)
  restoreSelection(editor, store.getState().lastAppliedMeta)
}, [editor, value])
```

Bind the undo keys explicitly — removing `prosemirror-history` does **not** leave `Mod-z`
unhandled, it lets it reach the browser's native contenteditable undo, which rewrites the DOM
behind ProseMirror's back and corrupts the document:

```ts
addKeyboardShortcuts: () => ({
  'Mod-z': () => { store.getState().undo(); return true },
  'Mod-Shift-z': () => { store.getState().redo(); return true },
  'Mod-y': () => { store.getState().redo(); return true },
}),
```

Returning `true` is what preempts the native behaviour; returning `false` here is the bug.

**Selection restoration is best-effort and must be labelled as such.** Exact restoration
needs ProseMirror _steps_, which this design does not keep — the store holds whole values.
Storing `{from, to}` offsets in `meta` and clamping them to the restored document's size
covers ordinary typing and formatting. Where the document changed shape enough that the
offsets are meaningless, clamp rather than throw. Write that limitation in a comment, not
only here.

- [ ] **Step 3: Verify, then commit.**

> Browser check: type a sentence, apply bold, type more, then hold `Cmd+Z`. Expect the bold to
> come off as one step, the typing in word-ish chunks, and the caret near the edit — not at
> the document start.

---

### Task 1.4: Selection toolbar

**Files:** Create `packages/react/src/richtext/BubbleToolbar.tsx` + test

**Contents, in order:** Heading 2 · Heading 3 · Bold · Italic · Strikethrough · Bullet list ·
Ordered list · Link. **No underline** (D3).

- [ ] **Step 1: Write the failing test** (boundary-mocked editor)

- renders exactly the eight buttons, in order
- a button reflects `editor.isActive(...)` via `aria-pressed`
- a button is disabled when `editor.can()` says the command is unavailable
- clicking a button runs the corresponding chain command
- `role="toolbar"`, an `aria-label` on every button, roving `tabindex`
- `Escape` returns focus to the editor without collapsing the selection

- [ ] **Step 2: Implement**

Use `@tiptap/react`'s `BubbleMenu`. **Iframe safety is the design constraint** (spec §8) —
this is the same failure already hit with Radix popovers on the canvas:

- do **not** portal to `document.body`; render in place or portal to the editor element's
  `ownerDocument.body`
- take all measurements from `element.ownerDocument.defaultView`, never ambient
  `window`/`document`
- resolve collisions against the iframe viewport so a selection near the frame's bottom flips
  the toolbar upward
- style with **inline literal token values** — Tailwind and the admin's CSS variables do not
  reach inside the canvas; mirror what the block controls already do
- animate in/out with `motion` + `AnimatePresence` at `0.15s easeInOut`, honouring
  `useReducedMotion`

- [ ] **Step 3: Verify, then commit.**

> Browser check in **both** mounts — the admin form and a richtext field inside a canvas
> block — including a selection near the bottom edge of the frame. jsdom has no layout, so
> placement cannot be asserted in a unit test; say so in the test file.

---

### Task 1.5: Link editing

**Files:** Create `link.ts`, `LinkBubble.tsx` + tests; wire into `BubbleToolbar`

- [ ] **Step 1: Write the failing tests**

`link.ts` is pure and gets real tests:

- `example.com` → `https://example.com`
- `http:`, `https:`, `mailto:`, `tel:` and site-relative `/about` are allowed
- **`javascript:` is rejected**, including obfuscated spacing/casing (`JavaScript:`,
  `java\tscript:`) — this is the security-relevant assertion, and it must be enforced in the
  Link extension's `validate`, not only in the input component, so pasted and migrated content
  is covered too
- external links serialise with `rel="noopener noreferrer"`; `target="_blank"` only when the
  per-field option is on (default off)

`LinkBubble.tsx`:

- with a selection, clicking Link swaps the toolbar for a URL input; `Enter` applies, `Escape`
  cancels and restores the toolbar
- with the caret inside a link, the bubble shows the truncated URL with Edit and Remove
- pasting a URL over a selection **wraps** it rather than replacing it
- it is not a modal: no focus trap, no backdrop

- [ ] **Step 2: Implement**, reusing Task 1.4's positioning helper rather than writing a
      second one.

- [ ] **Step 3: Verify, then commit.**

---

### Task 1.6: Paste sanitisation

**Files:** Create `packages/react/src/richtext/paste.ts` + test

- [ ] **Step 1: Write the failing tests using real clipboard payloads**

Fixture the actual `text/html` that Google Docs and Word put on the clipboard — it is far
uglier than anything written by hand, and it is what users will actually paste. Hand-written
fixtures pass while the real thing fails.

- `style`, `class`, `id`, `data-*`, `width`/`height` are stripped
- a pasted `<h2>` stays a heading (semantics preserved)
- a 14pt bold grey `<span>` becomes plain text, **not** a heading (appearance discarded)
- `<script>` and event-handler attributes never survive
- `Mod-Shift-v` inserts plain text
- **Markdown paste detection:** text with block-level Markdown structure (leading `#`, list
  markers, a fence) parses; a prose paragraph merely _containing_ `*` or `_` is inserted
  literally. Both directions need a test — the false-positive case is the one that annoys
  users daily.

- [ ] **Step 2: Implement** via `transformPastedHTML`. Note in a comment why this exists
      given the bounded schema: the schema drops unknown _nodes and marks_, but ignores
      unknown _attributes on known nodes_, so attribute stripping must be its own step.

- [ ] **Step 3: Verify, then commit.**

---

### Task 1.7: Placeholder

**Files:** Modify `RichTextEditor.tsx`, `RichTextInput.tsx`

- [ ] **Step 1: Test** — the resolved placeholder comes from `fieldPlaceholder(def)` in
      `@quoin/core`, so richtext matches every other field type; the empty first line shows
      `Type / for commands` to teach Phase 2's slash menu.
- [ ] **Step 2: Implement** with `@tiptap/extension-placeholder`, styling it inside the canvas
      with inline literals.
- [ ] **Step 3:** Confirm the empty-document value is `''` (Task 0.3) so the placeholder
      actually triggers — this is the join between the two phases and the likeliest place for
      a silent miss.
- [ ] **Step 4: Verify, then commit.**

---

### Task 1.8: Phase 1 gate

- [ ] **Step 1:** Rebuild `@quoin/core` → `@quoin/react` → `@quoin/admin`, then `pnpm check`.
- [ ] **Step 2:** Knip will likely flag `@tiptap/extension-*` if they are only referenced
      through the extension list — confirm they are genuinely imported before adding anything
      to `ignoreDependencies`. Do not silence a real finding.
- [ ] **Step 3: Browser verification pass**, in a **foreground tab** (a backgrounded tab
      throttles `requestAnimationFrame` and strands `motion` tweens mid-flight — this has
      already produced one false "the animation is broken" diagnosis in this repo):
      toolbar in both mounts, toolbar near the frame's bottom edge, link add/edit/remove,
      paste from Google Docs, undo during typing, undo of a formatting command, caret position
      after undo, `prefers-reduced-motion`.
- [ ] **Step 4:** Changeset — `'@quoin/react': minor`, `'@quoin/admin': minor` (the admin gains
      the history shortcuts).

---

## Self-Review

**Spec coverage**

| Spec                                           | Task                                                                                             |     |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------ | --- |
| D2 Markdown storage (§3)                       | 0.1–0.4                                                                                          | ✓   |
| §3.1 bounded schema, D3 no underline           | 0.2                                                                                              | ✓   |
| §3.2 determinism, canonical empty value        | 0.3                                                                                              | ✓   |
| §3.3 migration                                 | 0.5                                                                                              | ✓   |
| §3.4 sanitisation on load                      | 0.3 (`markdownToHtml`), asserted in 0.4                                                          | ✓   |
| §4 toolbar + §4.1 a11y                         | 1.4                                                                                              | ✓   |
| D4 §4.2 link editing                           | 1.5                                                                                              | ✓   |
| D5 §4.3 paste sanitisation                     | 1.6                                                                                              | ✓   |
| §8 iframe safety                               | 1.4 (helper reused by 1.5)                                                                       | ✓   |
| D7 §9 store-owned history, all five sub-points | 1.1, 1.2, 1.3                                                                                    | ✓   |
| §10 placeholder                                | 1.7                                                                                              | ✓   |
| §10 trailing paragraph                         | **not covered** — carried to Phase 2 with the node work, where the click-target handling belongs | ⚠   |

**Out of scope, by decision:** slash menu (Phase 2), node handles and keyboard reordering
(Phase 3), per-field `marks`/`nodes`/`inline` (Phase 4), media and custom nodes (Phase 5),
drag-to-reorder (§5.2, deferred by D6).

**Honest limitations, stated not hidden**

- **Selection restoration is approximate** (Task 1.3). Exact restoration needs ProseMirror
  steps; the store holds whole values. Offsets plus clamping cover ordinary editing.
- **Placement and caret behaviour cannot be unit-tested** — jsdom has no layout and ProseMirror
  selection is unreliable there. Those are browser checks, labelled in the test files, never
  asserted vacuously.
- **Phase 0 is a breaking change** to the stored format, hence `major` and a dry-run-first
  migration.
- **Open questions Q1 (heading levels), Q2 (node ids) and Q3 (mobile)** remain open and do not
  block: Q1 is one config value in Task 0.2, Q2 affects nothing here, Q3 is a Phase 1
  follow-up if touch support is wanted.

**Ordering rationale:** Phase 0 precedes Phase 1 because the schema bound in Task 0.2 is what
makes 1.6's sanitisation work and what 0.3's serialiser is built against; doing the UI first
means rewriting every fixture. Within Phase 1, the store (1.1) and the key bindings (1.2)
precede the editor rewire (1.3) because 1.3 cannot be demonstrated — or meaningfully tested —
until undo is reachable at all.
