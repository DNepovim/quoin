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
