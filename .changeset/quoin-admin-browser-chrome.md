---
'@quoin/admin': minor
---

The blocks field now frames its canvas as a browser window: a titlebar carrying squared-off window buttons, muted back/forward/reload glyphs and an address bar showing the document's route. It reads in the admin's own square, monospace language rather than imitating a real browser's chrome, and it is decoration only — the canvas has no history to navigate and nothing to reload — so everything but the address itself is hidden from assistive technology. `BrowserChrome` is exported for hosts that compose the canvas themselves.
