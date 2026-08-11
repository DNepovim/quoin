---
'@quoin/react': patch
---

richtext: the slash command menu no longer overflows the editor when it opens on
the last line.

It measures the space on either side of the caret and flips above when the list
would not fit below, anchoring by its bottom edge so its height never has to be
known in advance. Its height is also capped to whatever space the chosen side
actually has, so a very short editor scrolls the list instead of clipping it.

The measurement uses the editor's own document, which inside the canvas is the
iframe — and that frame sizes itself to its content and hides its overflow, so a
menu hanging past the last line was genuinely cut in half rather than merely
scrolled past.
