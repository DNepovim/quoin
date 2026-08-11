import { describe, expect, it } from 'vitest'
import { fieldPlaceholder } from './placeholder'

describe('fieldPlaceholder', () => {
  it('prefers the definition’s own placeholder', () => {
    expect(fieldPlaceholder({ placeholder: 'Say something', label: 'Title', name: 'title' })).toBe(
      'Say something',
    )
  })

  it('falls back to the label', () => {
    expect(fieldPlaceholder({ label: 'Sub heading', name: 'subHeading' })).toBe('Sub heading')
  })

  it('humanizes the name when there is nothing else', () => {
    expect(fieldPlaceholder({ name: 'heroHeadline' })).toBe('Hero headline')
    expect(fieldPlaceholder({ name: 'hero_headline' })).toBe('Hero headline')
    expect(fieldPlaceholder({ name: 'hero-headline' })).toBe('Hero headline')
  })

  it('is empty when the definition carries no hint at all', () => {
    expect(fieldPlaceholder({})).toBe('')
  })
})
