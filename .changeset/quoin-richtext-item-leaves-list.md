---
'@quoin/react': minor
---

richtext: a list item at either end of its list now moves out of the list,
carried in a list of its own, rather than refusing to move.

It lands on the far side of the list's neighbour rather than immediately beside
the list. That is not cosmetic: Markdown cannot keep two adjacent lists of the
same type apart, so a new list placed directly against the one it just left would
merge back into it on the next load and the move would appear to undo itself.
Clearing the neighbour is what makes the move survive a save. Where there is no
neighbour to clear there is nowhere safe to land, so the move is still refused,
and a one-item list travels as a whole rather than emptying itself.
