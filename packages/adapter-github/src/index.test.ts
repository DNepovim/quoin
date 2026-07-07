import { describe, expect, it } from 'vitest'
import { createGitHubAdapter } from './index'

describe('@quoin/adapter-github', () => {
  it('exposes createGitHubAdapter', () => {
    expect(typeof createGitHubAdapter).toBe('function')
  })
})
