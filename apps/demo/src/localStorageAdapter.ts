import type { Adapter, Changeset, CommitResult } from '@quoin/core'

const PREFIX = 'quoin-demo:'
const SEEDED = `${PREFIX}__seeded__`

/**
 * A browser-only {@link Adapter} backed by localStorage — no server needed.
 * Files persist across refresh; `commit` writes the whole changeset at once.
 * The `seed` is written only on first run (until localStorage is cleared).
 */
export function createLocalStorageAdapter(seed: Record<string, string> = {}): Adapter {
  if (!localStorage.getItem(SEEDED)) {
    for (const [path, content] of Object.entries(seed)) {
      localStorage.setItem(PREFIX + path, content)
    }
    localStorage.setItem(SEEDED, '1')
  }

  const paths = (): string[] =>
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX) && k !== SEEDED)
      .map((k) => k.slice(PREFIX.length))

  return {
    list(dir) {
      const prefix = dir.endsWith('/') ? dir : `${dir}/`
      return Promise.resolve(paths().filter((p) => p.startsWith(prefix)))
    },
    read(path) {
      return Promise.resolve(localStorage.getItem(PREFIX + path))
    },
    commit(changeset: Changeset): Promise<CommitResult> {
      for (const change of changeset.changes) {
        if (change.op === 'write') localStorage.setItem(PREFIX + change.path, change.content)
        else if (change.op === 'delete') localStorage.removeItem(PREFIX + change.path)
      }
      return Promise.resolve({ commit: `local-${Date.now()}` })
    },
  }
}
