import { describe, expect, it } from 'vitest'
import { version } from './index'

describe('@quoin/adapter-github', () => {
  it('exposes a package version string', () => {
    expect(version).toBe('0.0.0')
  })
})
