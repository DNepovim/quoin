import type { QuoinConfig } from '@quoin/core'
import { describe, expect, it } from 'vitest'
import { buildAdminNav } from './buildAdminNav'

const config: QuoinConfig = {
  collections: {
    home: { type: 'single', label: 'Home', fields: {} },
    posts: { type: 'multiple', label: 'Blog', slug: { from: 'title' }, fields: {} },
  },
}

describe('buildAdminNav', () => {
  it('maps collections to nav items in declaration order', () => {
    expect(buildAdminNav(config)).toEqual([
      { id: 'home', label: 'Home', type: 'single' },
      { id: 'posts', label: 'Blog', type: 'multiple' },
    ])
  })

  it('returns an empty list for no collections', () => {
    expect(buildAdminNav({ collections: {} })).toEqual([])
  })
})
