---
'@quoin/react': minor
---

canvas: reordering a block with the move up/down buttons is now animated — the blocks slide to their new positions instead of snapping. Uses `motion`'s layout projection at the same 0.2s easing as the frame's resize, and honours `prefers-reduced-motion`.

Layout projection is switched off while a drag is in progress: dnd-kit already animates the displaced rows during a drag and owns the row's transform, so leaving both on would have the two fighting over the same property.
