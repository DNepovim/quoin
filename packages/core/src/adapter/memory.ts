import type { Adapter, Changeset, CommitResult } from './types'

/** A pure in-memory Adapter for tests and the playground. No persistence. */
export function createMemoryAdapter(initial: Record<string, string> = {}): Adapter {
  const files = new Map<string, string>(Object.entries(initial))
  let counter = 0

  return {
    list(dir) {
      const prefix = dir.endsWith('/') ? dir : `${dir}/`
      return Promise.resolve([...files.keys()].filter((p) => p.startsWith(prefix)))
    },
    read(path) {
      return Promise.resolve(files.has(path) ? files.get(path)! : null)
    },
    commit(changeset: Changeset): Promise<CommitResult> {
      for (const change of changeset.changes) {
        if (change.op === 'write') files.set(change.path, change.content)
        else if (change.op === 'writeBinary')
          files.set(change.path, `binary:${change.data.byteLength}`)
        else if (change.op === 'delete') files.delete(change.path)
      }
      counter += 1
      return Promise.resolve({ commit: `mem-${counter}` })
    },
  }
}
