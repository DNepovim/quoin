import type { QuoinConfig } from '@quoin/core'
import { describe, expect, it } from 'vitest'
import { buildAdminNav } from './buildAdminNav'

const config: QuoinConfig = {
  collections: {
    home: { type: 'single', label: 'Home', icon: 'House', fields: {} },
    posts: { type: 'multiple', label: 'Blog', slug: { from: 'title' }, fields: {} },
  },
}

describe('buildAdminNav', () => {
  it('maps collections to nav items in declaration order, carrying the icon through', () => {
    expect(buildAdminNav(config)).toEqual([
      { id: 'home', label: 'Home', type: 'single', icon: 'House' },
      { id: 'posts', label: 'Blog', type: 'multiple', icon: undefined },
    ])
  })

  it('returns an empty list for no collections', () => {
    expect(buildAdminNav({ collections: {} })).toEqual([])
  })
})
