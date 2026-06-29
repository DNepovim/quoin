import { describe, expect, it } from 'vitest'
import { injectStyles } from './head'

describe('injectStyles', () => {
  it('appends one stylesheet link per href to the document head', () => {
    const doc = document.implementation.createHTMLDocument('t')
    const created = injectStyles(doc, ['/site.css', 'https://fonts.example/css'])
    const links = [...doc.head.querySelectorAll('link[rel="stylesheet"]')] as HTMLLinkElement[]
    expect(links.map((l) => l.getAttribute('href'))).toEqual([
      '/site.css',
      'https://fonts.example/css',
    ])
    expect(created).toHaveLength(2)
  })

  it('does nothing for an empty list', () => {
    const doc = document.implementation.createHTMLDocument('t')
    expect(injectStyles(doc, [])).toEqual([])
    expect(doc.head.querySelectorAll('link').length).toBe(0)
  })
})
