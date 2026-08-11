---
'@quoin/react': patch
---

richtext: the node menu sizes to its content, and Delete reads as destructive.

The menu no longer caps its height and scrolls — capping put Duplicate and Delete
below a scroll line, so the two commands most worth reaching were the two least
visible. It now opens beside the handle rather than below it: with a horizontal
side the cross axis is vertical, so Radix _shifts_ the menu up or down to keep it
in view instead of flipping onto a side too short to hold it. That is what lets it
size to its content without being clipped.

Delete is shown in the destructive colour, icon included, so it reads as
destructive at a glance rather than only on reading the label. Commands carry an
optional `tone`, so any future destructive command gets the same treatment.
