# Richtext Editing — Design

**Date:** 2026-08-11
**Status:** Accepted — storage, history, link editing and paste sanitisation decided; ready for an implementation plan
**Supersedes:** the "richtext toolbar/UI deferred" note in `plans/2026-06-29-quoin-tiptap-richtext.md`
**Parent spec:** `specs/2026-06-23-git-cms-visual-editor-design.md` (§5.1 richtext, §6 content model)

## 1. Overview

Turn the `richtext` field from a bare Tiptap/StarterKit surface into a full editing
experience: a selection toolbar with link editing, per-node handles with a node menu,
slash commands, and Markdown input rules — usable identically in the admin form and inside
a block on the style-isolated canvas, with content stored as Markdown and undo owned by
the editor store.

### What exists today

| Piece                           | State                                                                                     |
| ------------------------------- | ----------------------------------------------------------------------------------------- |
| `@quoin/react` `RichTextEditor` | Tiptap `useEditor` + `StarterKit`, `value`↔`onChange`, external-value sync when unfocused |
| `@quoin/react` `RichText`       | Switches editor (edit) / `dangerouslySetInnerHTML` (public) on `field.setValue`           |
| `@quoin/admin` `RichTextInput`  | Wraps `RichTextEditor` for the `richtext` builtin                                         |
| Storage                         | HTML string (`editor.getHTML()`) — **changing**, see §3                                   |
| UI                              | **None** — no toolbar, no handles, no slash menu. Keyboard shortcuts only, via StarterKit |

### Decisions

| #   | Decision                                                                         | Where  |
| --- | -------------------------------------------------------------------------------- | ------ |
| D1  | Stay on Tiptap; do **not** adopt Tiptap Pro                                      | §2     |
| D2  | Store richtext as **Markdown**                                                   | §3     |
| D3  | **Drop underline** — no Markdown representation, and it reads as a broken link   | §3, §4 |
| D4  | **Link editing** is in scope, in the default toolbar                             | §4.2   |
| D5  | **Paste sanitisation** is in scope                                               | §4.3   |
| D6  | ~~Drag-to-reorder deferred~~ — **reinstated**; the handle drags and opens a menu | §5     |
| D7  | **The store owns history.** `prosemirror-history` is disabled                    | §9     |

## 2. Library: stay on Tiptap

The parent spec already chose Tiptap. Re-confirmed rather than re-opened, because the
requested feature set maps onto things Tiptap gives us and Slate does not:

|                        | Tiptap (ProseMirror)                                                           | Slate                                                                        |
| ---------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Document model         | ProseMirror schema — validity enforced by the schema, not by convention        | Plain JSON tree; invalid states are reachable and must be normalised by hand |
| Input rules (Markdown) | Built in; StarterKit already ships `# `, `- `, `1. `, `> `, ` ``` `, `**b**`   | Hand-written on every `insertText`                                           |
| Markdown serialisation | `prosemirror-markdown` — the same schema drives parse and serialise            | Hand-written both directions                                                 |
| Slash menu             | `@tiptap/suggestion` (same utility that powers Mention) — MIT, ships with core | Build from scratch                                                           |
| Selection toolbar      | `BubbleMenu` component in `@tiptap/react`                                      | Build from scratch                                                           |
| Cost                   | Drag handle is **paid (Tiptap Pro)** — not used; drag is built directly (§5.2) | N/A                                                                          |
| Already in the repo    | Yes — `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`                     | No                                                                           |

Slate's advantage is that its document model is "just React", which makes exotic custom
nodes easier. We do not need exotic nodes; we need a correct, schema-validated model that
round-trips to git.

## 3. Storage: Markdown

Richtext currently stores an **HTML string** inside a JSON document. That diffs badly — the
whole field is one line, so any edit rewrites all of it, and a reviewer reading a PR sees a
wall of tags. For a CMS whose pitch is "your content is in your repo", the stored form
should be the form a human reviews.

**Decision: serialise the ProseMirror document to Markdown.**

- `format: 'mdx'` collections — the field becomes the document body (or an MDX section).
  Line-per-block diffs, reviewable in a PR. This is the case Markdown is chosen for.
- `format: 'json'` collections — the field holds a Markdown **string**. The diff is still a
  single JSON line, but the content is readable, portable, and identical to what an `mdx`
  collection would hold, so moving a collection between formats is lossless.

### 3.1 The schema is now bounded by Markdown

Markdown is lossy, and that constraint is accepted deliberately: the editor's schema is
restricted to constructs Markdown can express.

**In:** paragraph, heading, bold, italic, strikethrough, inline code, link, bullet list,
ordered list, blockquote, code block (with language), horizontal rule, image, hard break.

**Out:** underline (D3), text colour, alignment, arbitrary spans and classes.

Underline is no loss — on the web, underlined non-link text reads as a broken link, and
strikethrough covers the "mark this text" intent while surviving the round-trip.

Project-registered custom nodes (§11) serialise to **MDX component syntax**; each node must
supply its serialiser alongside its `NodeView`, or it cannot be registered.

### 3.2 Serialiser requirements

Use `prosemirror-markdown` (add the dependency explicitly if `@tiptap/pm` does not already
vendor it) so parse and serialise are driven by the same schema.

- **Deterministic output.** Pin the bullet marker, emphasis characters, fence style, escape
  rules, line endings (LF) and trailing-whitespace handling. Non-deterministic serialisation
  means every save churns the file even when nothing changed — worse in git than the HTML
  we are replacing.
- **Canonical empty value** is `''`, not `<p></p>` and not `'\n'`. This keeps richtext
  consistent with `fieldPlaceholder()` in `@quoin/core`, which decides whether a field is
  empty.
- **Round-trip test.** `parse(serialise(doc))` must equal `doc` across a fixture corpus
  covering every node and mark in §3.1, plus nesting (list → paragraph → link) and escaping
  (literal `*`, `_`, `#`, `|` in prose).

### 3.3 Migration

Existing content is HTML. Parse it through ProseMirror with the new schema and serialise to
Markdown — a one-time script over the content directory. Anything outside the §3.1 schema
is dropped in the process (a stored `<u>` becomes plain text). Say so in the changeset; the
field has no toolbar today, so the amount of affected content should be near zero.

### 3.4 Sanitisation comes free

The parent spec assumes authors are trusted because they commit to the repo. That holds for
the author, but the public site renders stored content, and content can arrive via a pull
request from someone who is not the author. Parsing everything through a bounded ProseMirror
schema on load means anything not in §3.1 is discarded — sanitisation as a property of the
model rather than a separate pass.

## 4. Selection toolbar (bubble menu)

Appears on a non-empty text selection, anchored above it, flipping below when there is no
room. Built on `@tiptap/react`'s `BubbleMenu`.

**Default contents, in order:** Heading 2 · Heading 3 · Bold · Italic · Strikethrough ·
Bullet list · Ordered list · Link.

- **Two heading levels** as requested. They are H2/H3, not H1/H2 — a CMS document's H1 is
  normally the entry's `title` field, and letting an editor emit a second H1 inside body
  copy is a document-outline bug. Configurable per field (§7).
- Buttons reflect active state (`editor.isActive('bold')`) and disabled state
  (`editor.can().toggleBold()`).
- Styling follows the admin chrome: white fill, square corners, `--border`, shadow — and
  inside the canvas, inline styles with literal token values (§8).
- Appearance and disappearance are animated per `CLAUDE.md` (`motion` + `AnimatePresence`,
  0.15s for a small element), honouring `prefers-reduced-motion`.

### 4.1 Toolbar accessibility

Floating toolbars are routinely keyboard-hostile; this one must not be.

- `role="toolbar"` with roving `tabindex`, `aria-label` per button, `aria-pressed` for
  active marks.
- Reachable from the editor without a mouse, and `Escape` returns focus to the selection
  without collapsing it.
- Every toolbar action also has a keyboard shortcut, so the toolbar is a discovery aid
  rather than the only path.

### 4.2 Link editing

The most-used rich text operation, and unreachable without UI — there is no input rule for
it and the shortcut is not discoverable.

- **With a text selection:** clicking Link (or `Mod-k`) swaps the toolbar for a URL input.
  `Enter` applies, `Escape` cancels and restores the toolbar. The selection stays visible
  while the input is focused.
- **With the caret inside an existing link:** a link bubble anchored to the mark shows the
  URL as a truncated, clickable label with **Edit** and **Remove**.
- **Pasting a URL over a selection** wraps the selection in a link rather than replacing it.
  This is expected behaviour everywhere else, and its absence is always reported as a bug.
- **Normalisation:** a bare `example.com` becomes `https://example.com`. Allowed protocols
  are `http`, `https`, `mailto`, `tel` and site-relative paths (`/about`); anything else —
  `javascript:` first among them — is rejected with an inline message. Enforce this in the
  link extension's validation, not only in the input, so pasted and imported content is
  covered too.
- **Attributes:** external links get `rel="noopener noreferrer"`. `target="_blank"` is a
  per-field option, defaulting off — it belongs to the site's design, not the editor's.
- Neither bubble is a modal: no focus trap, no backdrop, and the document stays visible.

### 4.3 Paste sanitisation

Pasting from Word, Google Docs or a web page injects spans, inline fonts, colours, `mso-*`
styles and — worst — invisible structure that survives into the stored output.

- **The bounded schema does the heavy lifting.** ProseMirror drops anything not in §3.1
  while parsing pasted HTML, so the default paste path is already narrow. This is why the
  schema bound in §3.1 is a correctness feature and not only a storage one.
- **Strip presentational attributes explicitly** — `style`, `class`, `id`, `data-*`,
  `width`/`height` — via `transformPastedHTML`. The schema ignores unknown attributes on
  known nodes, so this needs to be its own step.
- **Preserve semantics, discard appearance.** A pasted `<h2>` stays a heading; a pasted
  14pt bold grey span becomes plain text, not a fake heading.
- **Plain-text paste** on `Mod-Shift-v` — the standard escape hatch for when sanitisation
  guesses wrong.
- **Markdown paste detection:** pasted plain text that parses as Markdown becomes rich
  content rather than landing literally. Guard it — a paragraph containing `*` or `_` in
  prose must not be reinterpreted; only apply when the text has block-level Markdown
  structure (a leading `#`, list markers, or a fence).
- **Test with real clipboard payloads**, not hand-written HTML. Fixture the actual
  `text/html` that Google Docs and Word put on the clipboard; it is far uglier than anything
  written by hand, and it is what users will actually paste.

## 5. Node handles

A handle appears in the gutter beside the top-level node under the pointer (paragraph,
heading, list, blockquote, code block).

**Side: left of the node.** This reverses an earlier decision. The handle was first
placed on the right, reasoning that a block already owns the **left** gutter for its
control rail and two stacked drag affordances would be ambiguous. In practice the two sit
at clearly different depths — the block rail is outside the block's card, the node handle
inside its padding — so they do not read as one column, and left matches where every
comparable editor puts it. Aligned to the editor's left edge rather than the text's, so it
forms a straight column.

The handle appears on hover over its node, animated in and out per `CLAUDE.md`. It must
survive the pointer leaving the editor: it sits _outside_ the editor element, so reaching
for it necessarily fires `mouseleave`, and without a grace period it unmounts before it can
be clicked.

### 5.1 Click → node menu

Clicking the handle selects the node and opens a menu for it:

- **Turn into** — Paragraph, Heading 2, Heading 3, Bullet list, Ordered list, Quote, Code block
- **Duplicate**
- **Delete**

Same popover mechanics, styling and animation as §4, and the same command registry the
slash menu uses (§6), so the two can never drift apart.

**Keyboard reordering ships here:** `Alt+Shift+↑/↓` moves the current node. It is cheap, it
is the accessible path, and with drag deferred it is the only way to reorder — so it is not
optional.

### 5.2 Drag to reorder

Dragging the handle moves the node. Built without `@tiptap/extension-drag-handle`, which is
Tiptap Pro and requires a paid licence.

The handle is `draggable`, and `dragstart` selects the node with a `NodeSelection` and hands
the resulting slice to ProseMirror by setting `view.dragging = { slice, move: true }`. That
assignment is what makes the drop _move_ the node rather than re-parse the clipboard —
the drag begins outside the editor's DOM, so ProseMirror's own `dragstart` handler never
runs and cannot set it. Dropping is then entirely ProseMirror's, including the drop cursor.

Two things this constrains:

- The handle must **not** `preventDefault` on `mousedown`, which would otherwise be the
  natural way to preserve the editor's selection — it stops the drag from ever starting.
- The animation cannot live on a `motion.button`: motion replaces the native drag props
  with its own gesture handlers. It goes on a wrapper instead.

## 6. Slash commands

Typing `/` opens a filtered command menu. Implemented with `@tiptap/suggestion`.

- **Trigger:** `/` **at the start of an empty top-level node only.** Not anywhere in the
  line — prose contains `and/or`, dates and paths, and a menu that opens mid-sentence is a
  bug. (The requested behaviour — "slash at start of the line" — is exactly this rule.)
- **Filtering:** typing after `/` filters by title and by alias (`h2`, `heading` and `title`
  all match Heading 2). Fuzzy matching is unnecessary; prefix plus substring on aliases is
  enough and is predictable.
- **Selection:** `Enter` applies the highlighted item, which is the **first** item by
  default. `↑`/`↓` move. `Escape` closes and leaves the literal `/` text. `Backspace` past
  the `/` closes.
- **Empty result:** show "No blocks found" rather than closing, so the user can see the menu
  is still capturing input and one more `Backspace` will help.
- **Items (v1):** the "Turn into" set from §5.1, plus Divider, Image, and any
  project-registered custom nodes (§11) — one shared registry.
- **Accessibility:** `role="listbox"` with `aria-activedescendant`. The query text stays in
  the document, so the caret and screen-reader focus never leave the editor.

## 7. Per-field schema restriction

Not requested, but it is what makes richtext usable in a CMS rather than just a text box —
and with Markdown storage (§3) it is also how a field declares the narrower subset it wants:

```ts
excerpt: {
  type: 'richtext',
  label: 'Excerpt',
  inline: true,                       // single paragraph, Enter does not create blocks
  marks: ['bold', 'italic', 'link'],  // toolbar and shortcuts limited to these
  nodes: [],                          // no headings, lists, quotes
}
```

This drives four things from one declaration: which Tiptap extensions are instantiated,
what the toolbar offers, what the slash menu offers, and what paste is allowed to introduce
(§4.3).

`inline: true` deserves its own note — excerpts, captions and subtitles want bold/italic
without ever becoming a multi-paragraph document. Today the only options are plain text (no
marks) or full richtext (too much).

## 8. Canvas constraint: everything must be iframe-safe

A richtext field appears in two places: the admin form (outer document) and inside a block
on the canvas (a **style-isolated iframe**). Every floating element in this spec — bubble
menu, link bubble, node menu, slash menu — is subject to the rule already learned with
Radix popovers on the canvas:

- **Never portal to `document.body`.** The default container is the outer document, but the
  anchor is measured in the iframe's coordinate space; the menu lands in the wrong place or
  off-screen. Render in place, or portal to the editor element's `ownerDocument.body`.
- **Measure via the element's own `ownerDocument` / `defaultView`**, never the ambient
  `document` / `window`.
- **Resolve collisions against the iframe's viewport** — that is what makes a menu near the
  bottom of the frame flip upward.
- **Style with inline literals inside the canvas.** Tailwind classes and the admin's CSS
  variables do not reach in. Mirror the admin tokens the way the block controls already do.
- The canvas frame **sizes itself to its content**, so a menu that overflows the frame is
  clipped — its height participates in that measurement, or it flips.

Write the positioning once, take the `ownerDocument` from the editor's DOM node, and both
mounts work. This cannot be tested in jsdom (no layout) — verify in the browser and say so
in the test, per the repo's testing convention.

## 9. History: the store owns it

**Decision: there is one history, in the Zustand store. `prosemirror-history` is disabled.**
The richtext editor holds no undo stack of its own; it connects to global state, and every
edit becomes a store command like any other block edit.

A single stack means `Cmd+Z` behaves identically whether the last action was typing a
sentence or reordering a block, and it removes the "which history owns this keystroke?"
ambiguity entirely. But it is not free — these five points are the work that makes it
correct, not assumptions that can be skipped:

**1. Disable StarterKit's history extension** — `StarterKit.configure({ history: false })`.
Leaving it on gives two stacks that silently diverge.

**2. Bind the undo/redo keys explicitly.** Removing `prosemirror-history` does not leave
`Mod-z` unhandled — it lets it fall through to the browser's **native contenteditable
undo**, which rewrites the DOM behind ProseMirror's back and corrupts the document. The
editor must bind `Mod-z`, `Mod-Shift-z` and `Mod-y` to the store's undo/redo and return
`true`, so the native behaviour is preempted. This is the failure mode most likely to be
missed, because it only surfaces after a specific edit sequence.

**3. The external-sync guard has to change.** Today the sync into the editor is gated on
`!editor.isFocused`, which was correct while undo could only happen outside the field.
Under store-owned history, undo fires _while the field is focused_ — the guard would
swallow exactly the update it exists to deliver. Replace it with an echo check: remember
the last value the editor emitted, and apply an incoming `value` only when it differs.
Store-driven changes then land whether focused or not, while the editor's own `onChange`
round-trip is ignored.

**4. Coalesce.** One store entry per keystroke makes undo unusable — the user holds `Cmd+Z`
and watches their paragraph disappear one character at a time. Group edits the way
`prosemirror-history` does: a new entry after roughly 500ms of inactivity, or when the edit
is not adjacent to the previous one. Formatting commands, node conversions and paste each
start a new entry.

**5. Restore the selection.** A store entry must carry the selection as ProseMirror
positions alongside the value, and the editor must reapply it after a store-driven
`setContent`. Without this, every undo drops the caret at the start or end of the document,
which reads as a bug even when the restored text is correct.

`setContent(value, false)` matters more under this model, not less: emitting an update from
a store-driven set would push the undo result straight back onto the stack as a fresh edit.

Acceptance check, in the browser: type a sentence, apply bold, type more, then undo — the
bold comes off as one step, the typing comes off in word-ish chunks, and the caret lands
where the edit was.

## 10. Other features worth having

Link editing and paste sanitisation have moved out of this list into §4.2 and §4.3.

| Feature                                                         | Why                                                                                                                                                          | Phase |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- |
| **Placeholder text**                                            | Reuse `fieldPlaceholder()` so richtext matches plain fields; "Type / for commands" on the empty first line teaches the slash menu                            | 1     |
| **Trailing paragraph**                                          | Clicking below the last node (especially a code block or image) must give a caret, or content becomes unreachable                                            | 1     |
| **Strikethrough, inline code, blockquote, divider, hard break** | Already in StarterKit and already in the Markdown schema; costs a toolbar or slash entry each                                                                | 1     |
| **Code block with language**                                    | Docs-shaped content needs it, and Markdown fences carry the language for free; `lowlight` for highlighting                                                   | 2     |
| **Images via the media pipeline**                               | Drop or paste an image → upload through the configured media store → insert node. The parent spec already defines a pluggable media store                    | 2     |
| **Character / word count**                                      | `@tiptap/extension-character-count`; pairs with a `maxLength` on the field definition                                                                        | 2     |
| **Project-registered custom nodes** (§11)                       | The CMS differentiator                                                                                                                                       | 2     |
| **Drag to reorder** (§5.2)                                      | Deferred by decision, not by oversight                                                                                                                       | 3     |
| **Tables**                                                      | Heavy, and awkward in Markdown beyond simple grids; only if content models demand it                                                                         | 3     |
| **Find & replace**                                              | Long-document nicety                                                                                                                                         | 3     |
| **Collaborative editing**                                       | Yjs works on the ProseMirror doc, so Markdown-as-storage does not block it — but it needs its own history model, which §9 deliberately centralises elsewhere | —     |

## 11. Project-registered custom nodes

The natural extension of §7 and the slash menu: let a project register its own nodes into
richtext, the way it already registers blocks into the canvas.

```ts
richtext: {
  nodes: [calloutNode, embedNode],
}
```

They appear in the slash menu and the node menu, render through a React `NodeView`, and —
per §3.1 — **must supply a Markdown/MDX serialiser to be registrable**. That requirement is
the price of Markdown storage, and it is worth stating up front rather than discovering it
when the first custom node fails to save.

This makes richtext an editing surface for the project's own components rather than a fixed
set of HTML tags — the same idea as blocks, one level down. Design the registry in v1 even
if the first custom node ships later; retrofitting a registry is expensive.

## 12. Open questions

- **Q1 — Heading levels.** H2/H3 as recommended, or H1/H2 as literally requested? Depends
  on whether the site template renders the entry `title` as the page H1. _Non-blocking — it
  is one config value._
- **Q2 — Node ids.** Stable per-node ids would enable "copy link to block", comments and
  collaborative cursors, but Markdown has nowhere natural to put them. Assume no node ids
  unless one of those features is wanted.
- **Q3 — Mobile.** A selection bubble is awkward on touch, where the OS already shows its
  own selection menu. Fixed toolbar fallback under a breakpoint, or accept desktop-first?

_Resolved:_ storage format → Markdown (§3); underline → dropped (§3.1); drag handle →
deferred (§5.2); history → store-owned (§9).

## 13. Suggested phasing

0. **Storage.** Markdown serialiser, bounded schema, determinism and round-trip tests,
   migration script. First, because doing it after the UI means redoing every fixture — and
   because §4.3's sanitisation and §11's registry both depend on the schema bound here.
1. **Toolbar, links and history.** Bubble menu, link mark plus link bubble, paste
   sanitisation, placeholder, iframe-safe positioning (§8), and the history rewiring in §9.
   The largest value per unit of risk, and it settles the positioning problem everything
   else depends on.
2. **Slash menu.** `@tiptap/suggestion` over a command registry shared with the node menu.
3. **Node handles.** Hover detection, handle placement, node menu reusing phase 2's
   registry, keyboard reordering.
4. **Schema restriction and `inline`.** Field-level `marks`/`nodes`.
5. **Media, custom nodes, counts.** Then drag-to-reorder (§5.2) when it is wanted.

Phases 1–3 are each independently shippable and independently valuable.
