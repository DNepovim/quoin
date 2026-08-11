---
'@quoin/react': patch
---

richtext: the node menu closes when you click away.

It is now a Radix popover rather than hand-rolled positioning, which brings
dismiss-on-outside-click, Escape, focus management and collision handling that
were all missing or duplicated before. Like the canvas insert menu it is
deliberately **not portalled**, so it flips and shifts against the canvas frame's
own viewport rather than the outer page's.

Radix binds its dismiss listener to the document its content lives in — the
canvas iframe — so a click out in the surrounding admin never reached it and left
the menu stranded open over the canvas. That case is handled explicitly, the same
way the undo shortcuts already listen on both documents.
