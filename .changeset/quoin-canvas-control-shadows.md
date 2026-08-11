---
'@quoin/react': patch
---

canvas: the block controls and the insert menu carry a shadow, so they read as chrome floating over the page rather than part of it.

The insert menu is now a Radix `Popover` (`@radix-ui/react-popover`), replacing the hand-rolled popup: Radix owns dismissal (outside pointerdown, Escape, focus return) and collision handling, so the menu flips above its button when the frame has no room below — which it never does at the last block, since the frame is exactly as tall as its content and does not scroll.

The content is deliberately **not** portalled. Radix's default container is the outer document, but the canvas tree lives in the style-isolated iframe whose coordinate space the trigger is measured in; left in place, Radix positions and flips against the frame's own viewport.
