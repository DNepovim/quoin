---
'@quoin/core': minor
'@quoin/react': minor
'@quoin/admin': patch
---

A richtext field can now say what it is allowed to hold. `richtext` becomes its own field definition — `RichTextFieldDef` — carrying `inline` (a single paragraph, for excerpts, captions and subtitles), `marks` and `nodes`. Omitting an option means everything is allowed; an empty array means none.

The restriction narrows the ProseMirror **schema**, not merely the toolbar, so a restricted field cannot acquire disallowed content by paste or by import either. An inline field's top node holds exactly one paragraph, which is why Enter has nothing to create and pasted blocks have nowhere to land. The bubble toolbar, node menu and slash menu each offer only what survives, filtered rather than disabled so the controls stay honest about what the field can hold; `paragraph` always survives, so a block can be turned back into plain text whatever else is restricted.
