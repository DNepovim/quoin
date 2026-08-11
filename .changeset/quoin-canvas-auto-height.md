---
'@quoin/react': minor
'@quoin/admin': minor
---

canvas: the editor frame sizes itself to its content instead of scrolling inside a fixed 28rem box. `CanvasFrame` measures the iframe document and tracks it with a `ResizeObserver` (with a `minHeight` floor so an empty canvas stays targetable), and the frame no longer scrolls — the page does. The admin's block list is correspondingly `sticky`, so it stays in view as a long document scrolls past.

Measuring the body rather than `documentElement` is deliberate: the latter's `scrollHeight` is floored at the viewport, which would ratchet the frame taller on every pass and never let it shrink.
