---
'@quoin/react': patch
'@quoin/admin': patch
---

richtext: dragging a block straight down the gutter now shows where it will land.

The handle used to sit _beside_ the editor rather than inside it, so a drag that
stayed in the gutter fired no events on the editor at all — you had to swerve
over the text before ProseMirror could work out a drop position and show its
cursor. The editor's box now reaches into the gutter and the handle sits within
it, so a purely vertical drag keeps reaching the editor the whole way down.

On the canvas a negative margin cancels the new padding, so the text stays
exactly where it was; in the admin form the control simply gains the room. The
drop cursor is also thicker and coloured now, so it reads as a drop target rather
than a stray caret.
