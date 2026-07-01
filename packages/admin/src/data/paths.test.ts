import type { CollectionDef } from '@quoin/core'
import { describe, expect, it } from 'vitest'
import { collectionListDir, slugFromFilePath } from './paths'

const posts: CollectionDef = {
  type: 'multiple',
  label: 'Blog',
  slug: { from: 'title' },
  fields: {},
}
const blog: CollectionDef = {
  type: 'multiple',
  label: 'Blog',
  path: 'src/content/blog',
  format: 'mdx',
  slug: { from: 'title' },
  i18n: true,
  fields: {},
}

describe('collectionListDir', () => {
  it('defaults to content/<name>', () => {
    expect(collectionListDir('posts', posts)).toBe('content/posts')
  })

  it('uses the configured path', () => {
    expect(collectionListDir('posts', blog)).toBe('src/content/blog')
  })

  it('appends the locale segment when i18n and a locale are given', () => {
    expect(collectionListDir('posts', blog, 'en')).toBe('src/content/blog/en')
  })

  it('ignores the locale when the collection is not i18n', () => {
    expect(collectionListDir('posts', posts, 'en')).toBe('content/posts')
  })
})

describe('slugFromFilePath', () => {
  it('strips the dir prefix and json extension', () => {
    expect(slugFromFilePath('content/posts/hello.json', 'content/posts')).toBe('hello')
  })

  it('strips the mdx extension', () => {
    expect(slugFromFilePath('src/content/blog/en/first-post.mdx', 'src/content/blog/en')).toBe(
      'first-post',
    )
  })
})
