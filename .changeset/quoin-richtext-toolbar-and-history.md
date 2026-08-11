---
'@quoin/react': minor
'@quoin/admin': minor
---

richtext: a selection toolbar, link editing, paste sanitisation and store-owned
undo.

Selecting text now raises a bubble toolbar — heading 2, heading 3, bold, italic,
strikethrough, bullet list, numbered list and link. It is a real toolbar for
assistive technology: `role="toolbar"`, a roving tab stop, `aria-pressed` state,
and `Escape` to hand the caret back. It positions itself against the editor's own
document, so it works identically in the admin form and inside the canvas iframe.

The link control swaps the toolbar for a URL field. Bare domains gain `https://`,
and hrefs are checked against an allowlist (`http`, `https`, `mailto`, `tel` and
relative paths) inside the Link extension itself, so pasted and imported content
is covered too — control characters are stripped before the protocol test, since
browsers strip them when resolving a URL. Links no longer force `target="_blank"`:
where a link opens belongs to the site, and Markdown cannot express it.

Pasted HTML is stripped of `style`, `class`, `id`, `data-*` and event-handler
attributes, and `<script>`/`<style>` elements are removed outright so their
contents cannot arrive as prose. Pasted plain text that has block-level Markdown
structure is parsed; prose that merely contains `*` or `_` is left alone.
`Mod-Shift-v` pastes plain text.

**Undo now belongs to the editor store.** ProseMirror's own history is disabled,
and the editor binds `Mod-z`/`Mod-Shift-z`/`Mod-y` to the store — necessary
because disabling history does not leave those keys unhandled, it lets them reach
the browser's native contenteditable undo, which rewrites the DOM behind
ProseMirror's back. `setValue` gained an optional `{ coalesce, meta }` argument:
edits sharing a tag within 500ms collapse into one undo entry, so a typing run
undoes as a run rather than a character at a time, and `meta` carries the
selection so the caret returns where the edit happened.

`@quoin/admin` mounts the undo/redo shortcuts globally. They are bound on the
canvas iframe's document as well as the page's, because a keydown inside an
iframe never bubbles out — without it, `Cmd+Z` did nothing whenever focus sat on
a block.

Richtext fields also show their placeholder now, resolved with the same
`fieldPlaceholder()` every other field type uses.
