---
'@quoin/react': minor
---

richtext: every list item gets its own handle.

Hovering a list previously offered one handle for the whole thing, so a list of
five points could only be moved as a block. Each item is now handled in its own
right — a list is usually several separate thoughts, and reordering one of them
is the common operation. The innermost item wins, so nested lists behave the same
way.

Move, duplicate and delete follow the same target and act on its **siblings**:
moving an item reorders it inside its list rather than shuffling the top-level
blocks, and it will not jump out of the list at either end — leaving the list is
a different operation from reordering. Deleting the last remaining item takes the
list with it, since a list with no items is invalid.

Converting a list item now lifts it out of the list first. The schema will not
hold a heading, quote or code block inside a list item, so those conversions
previously failed silently — a menu entry that does nothing is worse than one
that is absent.
