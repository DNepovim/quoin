---
'@quoin/react': minor
---

richtext: per-node handles, a node menu, and keyboard reordering.

Hovering a block reveals a handle in the gutter to its **right**. Right rather
than left because on the canvas a block already owns the left gutter for its own
controls, and two stacked drag affordances reordering different things would be
ambiguous. The handle survives the pointer leaving the editor to reach it — it
sits outside the editor element, so without that grace period it would vanish the
moment you set off towards it.

Clicking the handle selects the node and opens a menu: convert it to text, either
heading level, either list type, a quote or a code block, or duplicate or delete
it. The conversions come from the same registry the slash menu uses, so the two
cannot offer different things, and the menu flips above the handle when it would
not fit below — the same placement helper the slash menu uses.

`Alt+Shift+↑/↓` moves the current block up or down. With drag-to-reorder still
deferred this is the only way to reorder, so it is the feature rather than an
accessibility extra. At the ends of the document the keys are left unhandled
instead of being swallowed.

Duplicating a list appends its items rather than inserting a second list, because
Markdown cannot keep two adjacent lists of the same type apart — they always parse
back as one. Doing it this way means the editor shows immediately what a reload
would show anyway.
