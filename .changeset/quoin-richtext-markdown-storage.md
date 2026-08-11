---
'@quoin/react': minor
---

richtext: content is now stored as **Markdown** instead of an HTML string.

**This changes the stored value format.** A `richtext` field previously held
`editor.getHTML()`; it now holds Markdown produced by a ProseMirror serialiser.
Existing HTML content must be converted — `migrateRichtextHtml(value)` is
exported for that, returning the Markdown alongside a list of tags whose meaning
could not survive the conversion, and returning already-Markdown values
untouched so it is safe to run more than once.

Markdown was chosen because a git-based CMS should store the form a human
reviews: an HTML blob is a single JSON line that is rewritten in full on every
edit, whereas Markdown diffs line-per-block in a pull request. This also
corrects `mdx` collections, which wrote HTML into the Markdown body.

The editor's schema is now bounded by what Markdown can express: paragraph,
heading, bold, italic, strikethrough, inline code, link, bullet and ordered
lists, blockquote, code block with language, horizontal rule, image and hard
break. **Underline is removed** — it has no Markdown representation, and
underlined non-link text reads as a broken link on the web; strikethrough covers
the same intent and round-trips.

Because parsing routes everything through that bounded schema, the public render
path no longer passes raw HTML through: unknown tags, `<script>` and
`javascript:` hrefs are dropped rather than reaching the page. Link hrefs are
validated against an allowlist (`http`, `https`, `mailto`, `tel` and relative
paths) in the extension itself, so pasted and migrated content is covered too.

New exports: `markdownToHtml`, `markdownToDoc`, `docToMarkdown`,
`htmlToMarkdown`, `migrateRichtextHtml`, `richtextExtensions`, `richtextSchema`.
