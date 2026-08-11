---
'@quoin/react': minor
---

richtext: the node handle moves to the left gutter, drags to reorder, and its
menu no longer overflows the editor.

**Drag to reorder now works.** `dragstart` selects the node and hands the slice to
ProseMirror via `view.dragging`, which is what makes the drop move the node
rather than re-parse the clipboard — the drag begins outside the editor's DOM, so
ProseMirror's own handler never runs and cannot set it. Dropping, including the
drop cursor, is ProseMirror's. This reverses the earlier decision to defer drag.

**The handle is on the left**, aligned to the editor's left edge. It was
originally placed right to avoid crowding the block control rail, but in practice
the two sit at visibly different depths — the block rail outside the block's card,
the node handle inside its padding — and left is where comparable editors put it.

**Menu placement now clamps horizontally as well as vertically.** Anchored to a
handle in the gutter, the menu ran off the side of the frame and most of it was
invisible; the frame sizes itself to its content and hides its overflow, so that
was genuine clipping rather than something you could scroll to. It now slides back
into view rather than flipping, which is easier to follow.
