---
'@quoin/react': patch
---

Dropping a block in the richtext editor now leaves a caret inside the block that moved, rather than leaving the block selected. ProseMirror ends a drop with the moved node selected, which draws the whole block in the selection colour — it reads as an error state, and the next keystroke would replace the block instead of typing into it. A node selection made any other way is left alone.
