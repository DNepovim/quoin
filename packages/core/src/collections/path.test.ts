import { describe, expect, it } from 'vitest'
import { resolveContentPath } from './path'
import type { CollectionDef } from './types'

const single: CollectionDef = { type: 'single', label: 'Home', fields: {} }
const multiple: CollectionDef = {
  type: 'multiple',
  label: 'Blog',
  slug: { from: 'title' },
  fields: {},
}

describe('resolveContentPath', () => {
  it('single, default path + json', () => {
    expect(resolveContentPath('home', single)).toBe('content/home.json')
  })

  it('single, custom path + mdx', () => {
    expect(resolveContentPath('home', { ...single, path: 'src/content/home', format: 'mdx' })).toBe(
      'src/content/home.mdx',
    )
  })

  it('single, i18n', () => {
    expect(resolveContentPath('home', { ...single, i18n: true }, { locale: 'cs' })).toBe(
      'content/home/cs.json',
    )
  })

  it('multiple, default', () => {
    expect(resolveContentPath('blog', multiple, { slug: 'hello' })).toBe('content/blog/hello.json')
  })

  it('multiple, custom path + mdx + i18n', () => {
    expect(
      resolveContentPath(
        'blog',
        { ...multiple, path: 'src/content/blog', format: 'mdx', i18n: true },
        {
          slug: 'hello',
          locale: 'en',
        },
      ),
    ).toBe('src/content/blog/en/hello.mdx')
  })
})
