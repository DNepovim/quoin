---
'@quoin/core': minor
'@quoin/react': minor
'@quoin/admin': minor
---

fields: `placeholder` and `default` on a field definition now reach the UI. An empty inline field on the canvas paints its placeholder (via CSS on `:empty`, so the stand-in is never mistaken for content, typed over, or written to the store), and admin text/textarea/number inputs pass it through to the control. Fields with no `placeholder` fall back to their label, then to a stand-in humanized from the field name ("heroHeadline" → "Hero headline"), so a blank block is never invisible. New: `fieldPlaceholder(def)` exported from `@quoin/core`.
