import type { ChangeOp, Changeset, QuoinConfig } from '@quoin/core'
import { resolveContentPath, serializeDocument } from '@quoin/core'
import type { DocState } from '@quoin/react'
import { docStateKey } from './itemActions'

export function buildChangeset(
  config: QuoinConfig,
  docStates: DocState[],
  deletedKeys: readonly string[] = [],
): Changeset {
  const changes: ChangeOp[] = []
  for (const doc of docStates) {
    const def = config.collections[doc.collection]
    if (!def) continue
    const path = resolveContentPath(doc.collection, def, { slug: doc.slug, locale: doc.locale })
    if (deletedKeys.includes(docStateKey(doc))) {
      changes.push({ op: 'delete', path })
    } else {
      changes.push({
        op: 'write',
        path,
        content: serializeDocument(doc.data, def.format ?? 'json'),
      })
    }
  }
  return { message: `Update ${changes.length} document(s)`, changes }
}
