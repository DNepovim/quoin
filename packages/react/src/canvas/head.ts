const PLACEHOLDER_STYLE_ID = 'quoin-placeholder-style'

/**
 * Idempotently install the rule that paints `data-quoin-placeholder` on an empty
 * inline-editable element. CSS rather than DOM text, so the stand-in is never
 * mistaken for content, never typed over, and never written back to the store.
 */
export function injectPlaceholderStyle(doc: Document): void {
  if (doc.getElementById(PLACEHOLDER_STYLE_ID)) return
  const style = doc.createElement('style')
  style.id = PLACEHOLDER_STYLE_ID
  style.textContent = `[data-quoin-placeholder]:empty::before {
  content: attr(data-quoin-placeholder);
  color: #999999;
  pointer-events: none;
}`
  doc.head.appendChild(style)
}

/** Append a stylesheet <link> per href into the given document head. Returns the created links. */
export function injectStyles(doc: Document, hrefs: string[]): HTMLLinkElement[] {
  return hrefs.map((href) => {
    const link = doc.createElement('link')
    link.rel = 'stylesheet'
    link.href = href
    doc.head.appendChild(link)
    return link
  })
}
