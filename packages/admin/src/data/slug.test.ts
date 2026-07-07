import { describe, expect, it } from 'vitest'
import { slugify, uniqueSlug } from './slug'

describe('slugify', () => {
  it('lowercases and hyphenates', () => {
    expect(slugify('Hello World')).toBe('hello-world')
  })
  it('collapses punctuation and trims hyphens', () => {
    expect(slugify('  Foo -- Bar!  ')).toBe('foo-bar')
  })
  it('returns empty for empty-ish input', () => {
    expect(slugify('   ')).toBe('')
  })
})

describe('uniqueSlug', () => {
  it('returns the base when free', () => {
    expect(uniqueSlug('post', [])).toBe('post')
  })
  it('suffixes when taken', () => {
    expect(uniqueSlug('post', ['post', 'post-2'])).toBe('post-3')
  })
  it('falls back to untitled for empty base', () => {
    expect(uniqueSlug('', [])).toBe('untitled')
    expect(uniqueSlug('', ['untitled'])).toBe('untitled-2')
  })
})
