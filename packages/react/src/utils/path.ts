import { produce } from 'immer'

export function getPath(obj: unknown, path: string): unknown {
  if (!path) return obj
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc == null || typeof acc !== 'object') return undefined
    return (acc as Record<string, unknown>)[key]
  }, obj)
}

export function setPath<T>(obj: T, path: string, value: unknown): T {
  const keys = path.split('.')
  return produce(obj, (draft) => {
    let cursor = draft as Record<string, unknown>
    for (let i = 0; i < keys.length - 1; i++) {
      const key = keys[i]!
      if (cursor[key] == null || typeof cursor[key] !== 'object') cursor[key] = {}
      cursor = cursor[key] as Record<string, unknown>
    }
    cursor[keys[keys.length - 1]!] = value
  })
}
