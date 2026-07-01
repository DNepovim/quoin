import { defineConfig } from '@quoin/core'
import type { DocState } from '@quoin/react'
import { describe, expect, it } from 'vitest'
import { validatePending } from './validatePending'

const config = defineConfig({
  collections: {
    home: {
      type: 'single',
      label: 'Home',
      fields: { title: { type: 'text', required: true } },
    },
  },
})

describe('validatePending', () => {
  it('returns no entries when every document is valid', () => {
    const docs: DocState[] = [{ collection: 'home', data: { title: 'Hi' }, baseData: {} }]
    expect(validatePending(config, docs)).toEqual([])
  })

  it('reports a document that fails its schema', () => {
    const docs: DocState[] = [{ collection: 'home', data: {}, baseData: {} }]
    const invalid = validatePending(config, docs)
    expect(invalid).toHaveLength(1)
    expect(invalid[0]).toMatchObject({ collection: 'home' })
    expect(invalid[0]!.errors.length).toBeGreaterThan(0)
  })

  it('skips documents whose collection is not in the config', () => {
    const docs: DocState[] = [{ collection: 'ghost', data: {}, baseData: {} }]
    expect(validatePending(config, docs)).toEqual([])
  })
})
