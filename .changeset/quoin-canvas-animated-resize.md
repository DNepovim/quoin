---
'@quoin/react': minor
'@quoin/admin': patch
---

canvas: the frame animates between heights in both directions, so adding a block grows it and removing one collapses it rather than snapping.

Implemented as a CSS transition rather than with `motion`. The measured height is layout-critical, and keeping it in `style` means the frame always carries its true size: a JS-driven tween that is interrupted — a backgrounded tab throttles `requestAnimationFrame` — would otherwise strand the frame at a half-finished height with its content clipped. `prefers-reduced-motion` drops the transition entirely.

admin: the "Select a block to edit its options." prompt is gone from the block list.
