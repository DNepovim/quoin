---
'@quoin/react': patch
---

canvas: dragging a block no longer stretches it. The sortable row was rendering dnd-kit's full transform, which includes the `scaleX`/`scaleY` the vertical strategy derives from the height difference between the dragged block and the one it displaces — so a block visibly expanded and its content deformed mid-drag. It now renders the translation only.
