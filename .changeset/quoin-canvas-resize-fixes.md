---
'@quoin/react': patch
---

canvas: fix two frame-sizing bugs.

The frame grew with its content but never shrank again after removing a block. It measured `body.scrollHeight`, and a src-less iframe's document is in quirks mode — the body IS the scrolling element there, so its `scrollHeight` is floored at the viewport height and only ever ratchets up. It now measures a wrapper element around the portalled content instead.

Adding a block scrolled to it before the frame had resized around it, so the new block landed below the fold. The scroll now waits for the resize to land, and blocks carry a `scroll-margin` so they do not stop flush against the viewport edge, which was clipping the insert controls that straddle their top and bottom borders.
