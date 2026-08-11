---
'@quoin/react': minor
---

richtext: slash commands.

Typing `/` at the start of a line opens a command menu — Text, Heading 2,
Heading 3, Bullet list, Numbered list, Quote, Code block, Divider and Image.
Items filter as you type, by title and by alias, so `h2`, `heading` and `title`
all reach Heading 2. `Enter` applies the highlighted item, which is the first by
default; the arrows move, `Escape` closes and leaves the literal `/` in place,
and deleting back past the `/` closes it too. When nothing matches the menu stays
open and says so rather than vanishing, which would leave you unsure it was still
listening.

The trigger is deliberately narrow — only at the start of a line and never inside
a code block. Prose is full of `and/or`, dates and paths, and a menu that opens
mid-sentence is a bug rather than a feature.

The commands live in one exported registry (`RICHTEXT_COMMANDS`, `filterCommands`)
that the node menu will share, so the two can never offer different things.

The menu is a `listbox` with `aria-activedescendant`, and the query stays in the
document — the caret never leaves the editor, so typing continues to work
normally while the menu is open. It positions itself against the caret in the
editor's own document, so it behaves identically in the admin form and inside the
canvas iframe.

Also adds a trailing paragraph after a block that ends the document, so clicking
below a code block, image or divider still gives you a caret instead of leaving
the end of the document unreachable.
